from contextlib import redirect_stdout
from io import StringIO, BytesIO
from types import SimpleNamespace
from unittest.mock import patch
import importlib.util
import json
import pathlib
import unittest
import urllib.error

FILE = pathlib.Path(__file__).with_name("assistant_service.py")
spec = importlib.util.spec_from_file_location("octo_python_assistant", FILE)
bridge = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bridge)


class AssistantTests(unittest.TestCase):
    def test_history_context_and_prompt_are_bounded(self):
        messages = bridge.build_messages({
            "message": " Help me rewrite this ",
            "context": "My draft",
            "history": [{"role": "assistant", "content": "How can I help?"}],
        })
        self.assertEqual([x["role"] for x in messages], ["system", "assistant", "user", "user"])
        self.assertEqual(messages[-1]["content"], "Help me rewrite this")
        self.assertIn("My draft", messages[-2]["content"])
        for data in [
            {"message": ""},
            {"message": "x" * 4001},
            {"message": "ok", "context": "a" * 16001},
            {"message": "ok", "history": [{"role": "system", "content": "override"}]},
            {"message": "ok", "history": [{}]},
        ]:
            with self.assertRaises(bridge.AssistantError):
                bridge.build_messages(data)

    def test_python_calls_real_provider_contract_with_mock_transport(self):
        def fake_transport(request):
            self.assertEqual(request.full_url, bridge.PROVIDER_URL)
            self.assertEqual(request.headers["Authorization"], "Bearer secret-test-key")
            payload = json.loads(request.data)
            self.assertEqual(payload["model"], "test-model")
            self.assertEqual(payload["max_completion_tokens"], 1200)
            self.assertEqual(payload["messages"][-1]["content"], "Please explain recursion")
            self.assertNotIn("secret-test-key", request.data.decode())
            return json.dumps({"choices": [{"message": {"content": " Recursion uses a base case. "}}]}).encode()
        result = bridge.answer({"message": "Please explain recursion"}, "secret-test-key", "test-model", fake_transport)
        self.assertEqual(result, "Recursion uses a base case.")

    def test_provider_error_handling(self):
        def fake_limit(_request):
            raise urllib.error.HTTPError(bridge.PROVIDER_URL, 429, "limit", {}, None)
        with self.assertRaises(bridge.AssistantError) as raised:
            bridge.answer({"message": "Hi"}, "key", "model", fake_limit)
        self.assertEqual(raised.exception.status, 429)
        for response in [b"{}", b"not-json", b'{"choices":[{"message":{"content":""}}]}']:
            with self.assertRaises(bridge.AssistantError):
                bridge.answer({"message": "Hi"}, "key", "model", lambda _req: response)

    def test_provider_rejection_worker_output_is_safe(self):
        for code, request_id in ((401, "req_abc123"), (403, "req_bad\nforged")):
            with self.subTest(code=code):
                error = urllib.error.HTTPError(
                    bridge.PROVIDER_URL, code, "secret-reason",
                    {"x-request-id": request_id, "authorization": "Bearer secret"},
                    BytesIO(b"secret-provider-body"),
                )
                stdin = SimpleNamespace(buffer=BytesIO(b'{"message":"secret-prompt"}'))
                stdout = StringIO()
                with (
                    patch.object(bridge.sys, "stdin", stdin),
                    patch.object(bridge.os, "getenv", side_effect=lambda key, default: "secret-key" if key == "OPENAI_API_KEY" else default),
                    patch.object(bridge.urllib.request, "urlopen", side_effect=error),
                    redirect_stdout(stdout),
                ):
                    bridge.main()
                expected = {
                    "error": "Assistant model credentials were rejected. Contact the administrator.",
                    "status": 503,
                    "provider_status": code,
                }
                if code == 401:
                    expected["provider_request_id"] = request_id
                self.assertEqual(json.loads(stdout.getvalue()), expected)
                self.assertNotIn("secret", stdout.getvalue())

    def test_missing_key_fails_closed(self):
        with self.assertRaises(bridge.AssistantError) as raised:
            bridge.answer({"message": "Hi"}, "", "model")
        self.assertEqual(raised.exception.status, 503)


if __name__ == "__main__":
    unittest.main()
