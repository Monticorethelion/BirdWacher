package com.monticore.porchlightbirds;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Phone alerts (1.32.0): rare bird news, an empty feeder and a livestream that ended, worked out by the game itself (js/alerts.js) and booked here
 * with Android's alarm clock. No internet. The one permission is POST_NOTIFICATIONS, which Android 13 and up asks the
 * player about; older phones allow it unless the player switched the app's notifications off.
 *
 * Alarms are inexact (no exact-alarm permission): an alert can come a few minutes late while the phone sleeps. Android
 * forgets them when the phone restarts (that would need a second permission), so they come back the next time the game
 * is opened and closed.
 */
@CapacitorPlugin(name = "Alerts", permissions = @Permission(alias = "notify", strings = { Manifest.permission.POST_NOTIFICATIONS }))
public class AlertsPlugin extends Plugin {

    static final String PREFS = "porchlight.alerts";
    private static final int MAX = 24;

    /** status() resolves {state: 'granted' | 'denied' | 'prompt'}. */
    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(new JSObject().put("state", state()));
    }

    /** ask(): Android 13 and up show their yes-or-no prompt (once or twice; after that Android answers for the player). */
    @PluginMethod
    public void ask(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notify") == PermissionState.GRANTED) {
            call.resolve(new JSObject().put("state", state()));
            return;
        }
        requestPermissionForAlias("notify", call, "asked");
    }

    @PermissionCallback
    private void asked(PluginCall call) {
        call.resolve(new JSObject().put("state", state()));
    }

    /**
     * plan({items: [{at, title, body, channel}]}) replaces every booked alert with these. `at` is the phone's clock in ms;
     * `channel` is 'rare', 'seed' or 'stream' (each a channel in the phone's own settings for this app).
     */
    @PluginMethod
    public void plan(PluginCall call) {
        Context ctx = getContext();
        cancelBooked(ctx);
        JSArray items = call.getArray("items", new JSArray());
        AlarmManager alarms = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        int n = 0;
        long now = System.currentTimeMillis();
        try {
            for (int i = 0; i < items.length() && n < MAX; i++) {
                JSONObject it = items.getJSONObject(i);
                long at = it.getLong("at");
                if (at <= now) continue;
                Intent intent = new Intent(ctx, AlertReceiver.class)
                    .putExtra("title", it.optString("title", "Porchlight Birds"))
                    .putExtra("body", it.optString("body", ""))
                    .putExtra("channel", it.optString("channel", "rare"))
                    .putExtra("id", n + 1);
                PendingIntent pi = PendingIntent.getBroadcast(ctx, n, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                n++;
            }
        } catch (JSONException e) {
            call.reject("Those alerts could not be read", e);
            return;
        } finally {
            prefs(ctx).edit().putInt("booked", n).apply();
        }
        call.resolve(new JSObject().put("booked", n));
    }

    /** clear(): no alert booked, and the ones on show are taken away (the game is open: it tells you itself). */
    @PluginMethod
    public void clear(PluginCall call) {
        Context ctx = getContext();
        cancelBooked(ctx);
        prefs(ctx).edit().putInt("booked", 0).apply();
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancelAll();
        call.resolve();
    }

    /** openSettings(): the phone's own notification settings for this app, where a "no" can be turned into a "yes". */
    @PluginMethod
    public void openSettings(PluginCall call) {
        Context ctx = getContext();
        Intent intent = Build.VERSION.SDK_INT >= 26
            ? new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, ctx.getPackageName())
            : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx.getPackageName()));
        try {
            getActivity().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("This phone has no settings screen for that", e);
        }
    }

    private String state() {
        boolean on = NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
        if (Build.VERSION.SDK_INT < 33) return on ? "granted" : "denied";
        PermissionState p = getPermissionState("notify");
        if (p == PermissionState.GRANTED) return on ? "granted" : "denied";
        if (p == PermissionState.DENIED) return "denied";
        return "prompt";
    }

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** The alarms are told apart by their number (0..booked-1); the same intent with the same number finds each again. */
    private static void cancelBooked(Context ctx) {
        AlarmManager alarms = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        int booked = Math.max(MAX, prefs(ctx).getInt("booked", 0));
        for (int i = 0; i < booked; i++) {
            PendingIntent pi = PendingIntent.getBroadcast(ctx, i, new Intent(ctx, AlertReceiver.class), PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
            if (pi != null) {
                alarms.cancel(pi);
                pi.cancel();
            }
        }
    }
}
