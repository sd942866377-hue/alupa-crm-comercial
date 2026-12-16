package pe.alupa.crm;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.provider.MediaStore;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import java.io.File;

/**
 * @luP🔍 CRM: abre el CRM de campo (crm-campo-henry.vercel.app) a pantalla completa,
 * sin la barra de Chrome. Los cambios de la página llegan solos, sin reinstalar.
 * WhatsApp, llamadas, Google Calendar y mapas se abren en sus propias apps.
 */
public class MainActivity extends Activity {
    static final String HOST = "crm-campo-henry.vercel.app";
    static final String INICIO = "https://" + HOST + "/inicio";

    private static final int PEDIR_ARCHIVO = 10;
    private static final int PEDIR_UBICACION = 11;

    private WebView web;
    private ProgressBar barra;
    private LinearLayout sinInternet;

    private ValueCallback<Uri[]> archivoCallback;
    private Uri fotoCamara;
    private GeolocationPermissions.Callback ubicacionCallback;
    private String ubicacionOrigen;

    @Override
    protected void onCreate(Bundle guardado) {
        super.onCreate(guardado);

        FrameLayout raiz = new FrameLayout(this);
        raiz.setBackgroundColor(Color.parseColor("#08142E"));

        web = new WebView(this);
        raiz.addView(web, new FrameLayout.LayoutParams(-1, -1));

        barra = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        barra.setMax(100);
        FrameLayout.LayoutParams pb = new FrameLayout.LayoutParams(-1, dp(4));
        pb.gravity = Gravity.TOP;
        raiz.addView(barra, pb);

        sinInternet = crearPantallaSinInternet();
        raiz.addView(sinInternet, new FrameLayout.LayoutParams(-1, -1));
        sinInternet.setVisibility(View.GONE);

        setContentView(raiz);
        configurarWeb();

        if (guardado != null) {
            web.restoreState(guardado);
        } else {
            web.loadUrl(INICIO);
        }
        Actualizacion.revisar(this);
    }

    private int dp(int v) {
        return (int) (v * getResources().getDisplayMetrics().density + 0.5f);
    }

    private void configurarWeb() {
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setGeolocationEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setSupportMultipleWindows(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " AlupaCRMApp/1.2");

        CookieManager.getInstance().setAcceptCookie(true);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                return manejarEnlace(url);
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                CookieManager.getInstance().flush();
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) mostrarSinInternet();
            }

            @SuppressWarnings("deprecation")
            @Override
            public void onReceivedError(WebView v, int code, String desc, String url) {
                if (Build.VERSION.SDK_INT < 23) mostrarSinInternet();
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView v, int p) {
                barra.setProgress(p);
                barra.setVisibility(p >= 100 ? View.GONE : View.VISIBLE);
            }

            @Override
            public boolean onCreateWindow(WebView v, boolean dialogo, boolean gesto, Message msg) {
                // window.open(...) del CRM: WhatsApp y Google Calendar se abren en su app.
                final WebView temporal = new WebView(MainActivity.this);
                temporal.setWebViewClient(new WebViewClient() {
                    private boolean hecho = false;

                    private boolean abrir(String url) {
                        if (!hecho && url != null && !url.startsWith("about:")) {
                            hecho = true;
                            if (!manejarEnlace(url)) web.loadUrl(url);
                            temporal.destroy();
                        }
                        return true;
                    }

                    @Override
                    public boolean shouldOverrideUrlLoading(WebView w, String url) { return abrir(url); }

                    @Override
                    public void onPageStarted(WebView w, String url, android.graphics.Bitmap f) { abrir(url); }
                });
                WebView.WebViewTransport t = (WebView.WebViewTransport) msg.obj;
                t.setWebView(temporal);
                msg.sendToTarget();
                return true;
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(String origen, GeolocationPermissions.Callback cb) {
                if (!origen.contains(HOST)) { cb.invoke(origen, false, false); return; }
                if (tieneUbicacion()) { cb.invoke(origen, true, false); return; }
                ubicacionCallback = cb;
                ubicacionOrigen = origen;
                requestPermissions(new String[]{
                        Manifest.permission.ACCESS_FINE_LOCATION,
                        Manifest.permission.ACCESS_COARSE_LOCATION }, PEDIR_UBICACION);
            }

            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (archivoCallback != null) archivoCallback.onReceiveValue(null);
                archivoCallback = cb;
                return abrirSelectorDeFotos(params);
            }
        });

        web.setDownloadListener(new android.webkit.DownloadListener() {
            public void onDownloadStart(String url, String ua, String cd, String mime, long largo) { abrirFuera(url); }
        });
    }

    /** true si el enlace se abrió fuera (otra app); false si se queda dentro del CRM. */
    private boolean manejarEnlace(String url) {
        if (url == null) return true;
        Uri u = Uri.parse(url);
        String esquema = u.getScheme() == null ? "" : u.getScheme().toLowerCase();
        if ("https".equals(esquema) && HOST.equalsIgnoreCase(u.getHost())) {
            String ruta = u.getPath() == null ? "" : u.getPath();
            if (ruta.startsWith("/app/")) { abrirFuera(url); return true; }
            return false;
        }
        abrirFuera(url);
        return true;
    }

    private void abrirFuera(String url) {
        try {
            Intent i;
            if (url.startsWith("intent:")) {
                i = Intent.parseUri(url, Intent.URI_INTENT_SCHEME);
                i.addCategory(Intent.CATEGORY_BROWSABLE);
                i.setComponent(null);
                i.setSelector(null);
            } else if (url.startsWith("tel:")) {
                i = new Intent(Intent.ACTION_DIAL, Uri.parse(url));
            } else if (url.startsWith("mailto:")) {
                i = new Intent(Intent.ACTION_SENDTO, Uri.parse(url));
            } else {
                i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                i.addCategory(Intent.CATEGORY_BROWSABLE);
            }
            startActivity(i);
        } catch (Exception e) {
            Toast.makeText(this, "No encontré una app para abrir esto", Toast.LENGTH_LONG).show();
        }
    }

    private boolean abrirSelectorDeFotos(WebChromeClient.FileChooserParams params) {
        Intent galeria;
        try {
            galeria = params.createIntent();
        } catch (Exception e) {
            galeria = new Intent(Intent.ACTION_GET_CONTENT);
            galeria.setType("image/*");
        }
        galeria.addCategory(Intent.CATEGORY_OPENABLE);

        Intent[] extras = new Intent[0];
        fotoCamara = null;
        try {
            File carpeta = new File(getCacheDir(), FotosProvider.CARPETA);
            if (!carpeta.exists()) carpeta.mkdirs();
            String nombre = "foto_" + System.currentTimeMillis() + ".jpg";
            fotoCamara = Uri.parse("content://" + FotosProvider.AUTORIDAD + "/" + nombre);
            Intent camara = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            camara.putExtra(MediaStore.EXTRA_OUTPUT, fotoCamara);
            camara.setClipData(ClipData.newRawUri("foto", fotoCamara));
            camara.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            if (camara.resolveActivity(getPackageManager()) != null) extras = new Intent[]{ camara };
            else fotoCamara = null;
        } catch (Exception e) {
            fotoCamara = null;
        }

        Intent elegir = Intent.createChooser(galeria, "Foto del cliente");
        elegir.putExtra(Intent.EXTRA_INITIAL_INTENTS, extras);
        try {
            startActivityForResult(elegir, PEDIR_ARCHIVO);
            return true;
        } catch (Exception e) {
            archivoCallback = null;
            Toast.makeText(this, "No pude abrir la galería", Toast.LENGTH_LONG).show();
            return false;
        }
    }

    @Override
    protected void onActivityResult(int pedido, int resultado, Intent datos) {
        if (pedido != PEDIR_ARCHIVO) { super.onActivityResult(pedido, resultado, datos); return; }
        if (archivoCallback == null) return;
        Uri[] elegidos = null;
        if (resultado == RESULT_OK) {
            if (datos != null && datos.getData() != null) {
                elegidos = new Uri[]{ datos.getData() };
            } else if (datos != null && datos.getClipData() != null && datos.getClipData().getItemCount() > 0
                    && datos.getClipData().getItemAt(0).getUri() != null
                    && !datos.getClipData().getItemAt(0).getUri().equals(fotoCamara)) {
                elegidos = new Uri[]{ datos.getClipData().getItemAt(0).getUri() };
            } else if (fotoCamara != null && FotosProvider.existe(this, fotoCamara)) {
                elegidos = new Uri[]{ fotoCamara };
            }
        }
        archivoCallback.onReceiveValue(elegidos);
        archivoCallback = null;
    }

    private boolean tieneUbicacion() {
        if (Build.VERSION.SDK_INT < 23) return true;
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int pedido, String[] permisos, int[] resultados) {
        if (pedido == PEDIR_UBICACION && ubicacionCallback != null) {
            ubicacionCallback.invoke(ubicacionOrigen, tieneUbicacion(), false);
            ubicacionCallback = null;
            ubicacionOrigen = null;
        }
    }

    private LinearLayout crearPantallaSinInternet() {
        LinearLayout c = new LinearLayout(this);
        c.setOrientation(LinearLayout.VERTICAL);
        c.setGravity(Gravity.CENTER);
        c.setBackgroundColor(Color.parseColor("#08142E"));
        c.setPadding(dp(32), dp(32), dp(32), dp(32));
        c.setClickable(true);

        TextView t = new TextView(this);
        t.setText("📶 No hay conexión a internet");
        t.setTextColor(Color.WHITE);
        t.setTextSize(20);
        t.setGravity(Gravity.CENTER);
        c.addView(t);

        TextView d = new TextView(this);
        d.setText("Revisa tus datos o el wifi y toca Reintentar.");
        d.setTextColor(Color.parseColor("#C9D3E8"));
        d.setTextSize(16);
        d.setGravity(Gravity.CENTER);
        d.setPadding(0, dp(12), 0, dp(24));
        c.addView(d);

        Button b = new Button(this);
        b.setText("Reintentar");
        b.setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) {
                sinInternet.setVisibility(View.GONE);
                String actual = web.getUrl();
                if (actual == null || actual.startsWith("data:") || actual.startsWith("about:")) web.loadUrl(INICIO);
                else web.reload();
            }
        });
        c.addView(b, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return c;
    }

    private void mostrarSinInternet() {
        sinInternet.setVisibility(View.VISIBLE);
    }

    @Override
    public void onBackPressed() {
        if (sinInternet.getVisibility() == View.VISIBLE) { super.onBackPressed(); return; }
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle s) {
        super.onSaveInstanceState(s);
        web.saveState(s);
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }
}
