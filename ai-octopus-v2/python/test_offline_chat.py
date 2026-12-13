import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("offline_chat", Path(__file__).with_name("offline_chat.py"))
offline = importlib.util.module_from_spec(spec)
spec.loader.exec_module(offline)


class MockModel:
    def __init__(self, **options):
        self.options = options
        self.calls = []

    def create_chat_completion(self, **kwargs):
        self.calls.append(kwargs)
        return {"choices": [{"message": {"content": "  Namaste! Python is useful for ML.  "}}]}


class OfflineChatTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / "model.gguf"
        self.path.write_bytes(b"fixture-not-a-real-model")

    def make_chat(self):
        holder = []
        def loader(**options):
            model = MockModel(**options)
            holder.append(model)
            return model
        return offline.OfflineChat(self.path, loader=loader), holder

    def test_only_local_gguf_is_accepted(self):
        with self.assertRaises(ValueError):
            offline.validate_model_path(Path(self.temp.name) / "missing.gguf")
        with self.assertRaises(ValueError):
            offline.validate_model_path(Path(self.temp.name) / "wrong.bin")
        self.assertEqual(offline.validate_model_path(self.path), self.path)

    def test_chat_calls_only_injected_local_model_and_remembers_context(self):
        chat, holder = self.make_chat()
        result = chat.ask("Explain Python")
        self.assertIn("Python", result)
        self.assertEqual(holder[0].calls[0]["messages"][-1]["content"], "Explain Python")
        chat.ask("Now summarize")
        roles = [m["role"] for m in holder[0].calls[-1]["messages"]]
        self.assertEqual(roles, ["system", "user", "assistant", "user"])
        chat.clear()
        self.assertEqual(len(chat.history), 0)

    def test_bounds_and_history_sanitization(self):
        with self.assertRaises(ValueError):
            offline.validate_message(" ")
        with self.assertRaises(ValueError):
            offline.validate_message("a" * 4001)
        with self.assertRaises(ValueError):
            offline.build_messages("Hello", [("system", "unsafe")])
        chat, holder = self.make_chat()
        with self.assertRaises(ValueError):
            chat.ask("Hello", max_tokens=0)
        self.assertEqual(len(holder[0].calls), 0)

    def test_model_loader_validation(self):
        with self.assertRaises(ValueError):
            offline.OfflineChat(self.path, context_size=100, loader=MockModel)
        with self.assertRaises(ValueError):
            offline.OfflineChat(self.path, threads=0, loader=MockModel)


if __name__ == "__main__":
    unittest.main()
