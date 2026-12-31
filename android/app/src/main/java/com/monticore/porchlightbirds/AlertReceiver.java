package com.monticore.porchlightbirds;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

/**
 * A booked alert is due (AlertsPlugin): show it, unless the game is on screen right now (it says so itself) or the player
 * has notifications off. Not exported: only this app's own alarms reach it.
 */
public class AlertReceiver extends BroadcastReceiver {

    /** True while the game is on screen (MainActivity onResume / onPause). */
    static volatile boolean inFront = false;

    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (inFront) return;
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        NotificationManagerCompat nm = NotificationManagerCompat.from(ctx);
        if (!nm.areNotificationsEnabled()) return;
        String asked = intent.getStringExtra("channel");
        String channel = "seed".equals(asked) || "stream".equals(asked) ? asked : "rare";
        makeChannels(ctx);
        Intent open = new Intent(ctx, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String body = intent.getStringExtra("body");
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, channel)
            .setSmallIcon(R.drawable.ic_stat_bird)
            .setColor(0xFFC9772B)
            .setContentTitle(intent.getStringExtra("title"))
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setContentIntent(tap)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT);
        try {
            nm.notify(intent.getIntExtra("id", 1), b.build());
        } catch (SecurityException e) {
            // permission taken away between the check and the post: nothing to show
        }
    }

    /** The three kinds of alert, each with its own switch in the phone's settings for this app too. */
    static void makeChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel rare = new NotificationChannel("rare", "Rare bird news", NotificationManager.IMPORTANCE_DEFAULT);
        rare.setDescription("When a rare bird is reported a long way from its usual range, and when one turns up at your porch.");
        NotificationChannel seed = new NotificationChannel("seed", "Empty feeder", NotificationManager.IMPORTANCE_DEFAULT);
        seed.setDescription("When the feeder on your porch runs out of seed.");
        NotificationChannel stream = new NotificationChannel("stream", "Stream over", NotificationManager.IMPORTANCE_DEFAULT);
        stream.setDescription("When your livestream wraps up and its recap is ready in the studio.");
        nm.createNotificationChannel(rare);
        nm.createNotificationChannel(seed);
        nm.createNotificationChannel(stream);
    }
}
