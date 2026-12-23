package com.monticore.porchlightbirds;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Settings, "Download .json": an Android WebView ignores web page downloads, so Android's own "save as" screen asks the
 * player where to put the file. It needs no permission: the app may only write to the one file the player picks.
 */
@CapacitorPlugin(name = "SaveFile")
public class SaveFilePlugin extends Plugin {

    /** save({name, text}) resolves {saved: false} when the player backs out, and fails when the file can't be written. */
    @PluginMethod
    public void save(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/json")
            .putExtra(Intent.EXTRA_TITLE, call.getString("name", "porchlight-save.json"));
        try (OutputStream out = new FileOutputStream(waiting())) {
            out.write(call.getString("text", "").getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            call.reject("The save could not be written", e);
            return;
        }
        try {
            startActivityForResult(call, intent, "placeChosen");
        } catch (ActivityNotFoundException e) {
            call.reject("This phone has no screen for choosing a place", e);
        }
    }

    /** `call` is null when Android ended the app while the player was choosing: the page that asked is gone, the text is not. */
    @ActivityCallback
    private void placeChosen(PluginCall call, ActivityResult result) {
        Uri file = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || file == null) {
            waiting().delete();
            if (call != null) call.resolve(new JSObject().put("saved", false));
            return;
        }
        try (InputStream in = new FileInputStream(waiting()); OutputStream out = getContext().getContentResolver().openOutputStream(file, "wt")) {
            if (out == null) throw new IOException("No file to write to");
            byte[] part = new byte[8192];
            for (int n; (n = in.read(part)) > 0; ) out.write(part, 0, n);
        } catch (IOException | RuntimeException e) {
            if (call != null) call.reject("The save could not be written", e);
            return;
        } finally {
            waiting().delete();
        }
        if (call != null) call.resolve(new JSObject().put("saved", true));
    }

    /** The save text, kept in the app's own cache until the player has picked a place. */
    private File waiting() {
        return new File(getContext().getCacheDir(), "save-to-write.json");
    }

    /** Android closes an app that hands it too much state, and Capacitor would hand it the whole save. So keep none. */
    @Override
    protected Bundle saveInstanceState() {
        return null;
    }
}
