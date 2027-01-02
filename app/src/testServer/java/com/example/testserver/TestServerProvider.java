package com.example.testserver;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.functions.FirebaseFunctions;
import com.google.firebase.storage.FirebaseStorage;
import java.io.BufferedReader;
import java.io.InputStreamReader;

/**
 * Android's counterpart of ios/ProHost/App/TestServer.swift, in builds made with -PwithTestServer only (.github/workflows/android-records.yml):
 * Firebase is set up for the made-up project "demo-prohost" on the emulators of the computer that runs the phone, so such a build can't
 * reach the real project at all. No other build holds any of it.
 */
public final class TestServerProvider extends ContentProvider {
    private static final String HOST = "10.0.2.2";

    @Override
    public boolean onCreate() {
        StringBuilder key = new StringBuilder("A");
        for (int i = 0; i < 38; i++) key.append('x');
        FirebaseApp.initializeApp(getContext(), new FirebaseOptions.Builder()
            .setApplicationId("1:100000000000:android:0000000000000000000000")
            .setGcmSenderId("100000000000")
            .setApiKey(key.toString())
            .setProjectId("demo-prohost")
            .setStorageBucket("demo-prohost.appspot.com")
            .build());
        FirebaseAuth.getInstance().useEmulator(HOST, 9099);
        FirebaseFirestore.getInstance().useEmulator(HOST, 8080);
        FirebaseFunctions.getInstance("europe-west1").useEmulator(HOST, 5001);
        FirebaseStorage.getInstance("gs://prohost-f766f.firebasestorage.app").useEmulator(HOST, 9199);
        // The records test: `adb shell setprop debug.prohost.crash 1` ends the app five seconds after it opens.
        if ("1".equals(property("debug.prohost.crash"))) {
            new Handler(Looper.getMainLooper()).postDelayed(() -> { throw new IllegalStateException("crash for the test"); }, 5_000);
        }
        return true;
    }

    private static String property(String name) {
        try (BufferedReader out = new BufferedReader(new InputStreamReader(new ProcessBuilder("getprop", name).start().getInputStream()))) {
            String line = out.readLine();
            return line == null ? "" : line.trim();
        } catch (java.io.IOException e) {
            return "";
        }
    }

    @Override public Cursor query(Uri uri, String[] projection, String selection, String[] args, String order) { return null; }
    @Override public String getType(Uri uri) { return null; }
    @Override public Uri insert(Uri uri, ContentValues values) { return null; }
    @Override public int delete(Uri uri, String selection, String[] args) { return 0; }
    @Override public int update(Uri uri, ContentValues values, String selection, String[] args) { return 0; }
}
