package com.octoai.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(OctoDocumentPlugin.class);
        registerPlugin(OctoOfflinePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
