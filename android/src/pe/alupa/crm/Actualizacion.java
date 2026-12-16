package pe.alupa.crm;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Al abrir la app revisa si hay una versión más nueva publicada en la página de descarga.
 * Si la hay, muestra "Hay una actualización" con un botón que abre la descarga del APK.
 * El usuario toca Instalar; Android no deja que se instale sola fuera de la Play Store.
 */
final class Actualizacion {
    static final String PAGINA = "https://crm-campo-henry.vercel.app/app/";
    static final String VERSION_URL = PAGINA + "version.json";
    static final String APK_URL = PAGINA + "AlupaCRM.apk";

    private Actualizacion() { }

    static void revisar(final Activity a) {
        new Thread(new Runnable() {
            public void run() {
                final int actual = versionActual(a);
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) new URL(VERSION_URL + "?t=" + System.currentTimeMillis()).openConnection();
                    c.setConnectTimeout(8000);
                    c.setReadTimeout(8000);
                    c.setUseCaches(false);
                    if (c.getResponseCode() != 200) return;
                    BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"));
                    StringBuilder sb = new StringBuilder();
                    String linea;
                    while ((linea = r.readLine()) != null && sb.length() < 4000) sb.append(linea);
                    r.close();
                    JSONObject j = new JSONObject(sb.toString());
                    final int nueva = j.optInt("versionCode", 0);
                    final String nombre = j.optString("versionName", "");
                    final String nota = j.optString("nota", "");
                    if (nueva > actual) {
                        a.runOnUiThread(new Runnable() {
                            public void run() { mostrar(a, nombre, nota); }
                        });
                    }
                } catch (Exception e) {
                    // Sin internet o la página no responde: no molestar al usuario.
                } finally {
                    if (c != null) c.disconnect();
                }
            }
        }).start();
    }

    private static int versionActual(Activity a) {
        try {
            PackageInfo p = a.getPackageManager().getPackageInfo(a.getPackageName(), 0);
            return p.versionCode;
        } catch (Exception e) {
            return Integer.MAX_VALUE;
        }
    }

    private static void mostrar(final Activity a, String nombre, String nota) {
        if (a.isFinishing() || (Build.VERSION.SDK_INT >= 17 && a.isDestroyed())) return;
        String msg = "Ya está lista la versión " + (nombre.length() > 0 ? nombre : "nueva") + " de tu CRM @luP🔍.";
        if (nota.length() > 0) msg += "\n\n" + nota;
        msg += "\n\nToca Descargar, abre el archivo y toca Instalar. No pierdes tus clientes ni tu sesión.";
        new AlertDialog.Builder(a)
                .setTitle("Hay una actualización")
                .setMessage(msg)
                .setPositiveButton("Descargar", new DialogInterface.OnClickListener() {
                    public void onClick(DialogInterface d, int w) {
                        try {
                            a.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(APK_URL)));
                        } catch (Exception e) {
                            Toast.makeText(a, "Abre " + PAGINA + " en tu navegador", Toast.LENGTH_LONG).show();
                        }
                    }
                })
                .setNegativeButton("Más tarde", null)
                .show();
    }
}
