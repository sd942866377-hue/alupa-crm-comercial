package pe.alupa.crm;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;

/** Guarda la foto que toma la cámara en la caché de la app, para subirla al CRM. */
public class FotosProvider extends ContentProvider {
    static final String AUTORIDAD = "pe.alupa.crm.fotos";
    static final String CARPETA = "fotos";

    private static File archivo(Context ctx, Uri uri) throws FileNotFoundException {
        String nombre = uri.getLastPathSegment();
        if (nombre == null || nombre.contains("/") || nombre.contains("..") || !nombre.endsWith(".jpg"))
            throw new FileNotFoundException();
        File carpeta = new File(ctx.getCacheDir(), CARPETA);
        if (!carpeta.exists()) carpeta.mkdirs();
        return new File(carpeta, nombre);
    }

    static boolean existe(Context ctx, Uri uri) {
        try {
            File f = archivo(ctx, uri);
            return f.exists() && f.length() > 0;
        } catch (Exception e) {
            return false;
        }
    }

    @Override public boolean onCreate() {
        // Borra fotos viejas (más de 2 días) para no llenar el celular.
        try {
            File carpeta = new File(getContext().getCacheDir(), CARPETA);
            File[] fs = carpeta.listFiles();
            long limite = System.currentTimeMillis() - 2L * 24 * 3600 * 1000;
            if (fs != null) for (File f : fs) if (f.lastModified() < limite) f.delete();
        } catch (Exception ignored) { }
        return true;
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String modo) throws FileNotFoundException {
        File f = archivo(getContext(), uri);
        int m = (modo != null && modo.contains("w"))
                ? ParcelFileDescriptor.parseMode(modo.contains("t") ? modo : modo + "t")
                : ParcelFileDescriptor.MODE_READ_ONLY;
        if (m == ParcelFileDescriptor.MODE_READ_ONLY && !f.exists()) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(f, m);
    }

    @Override
    public Cursor query(Uri uri, String[] proj, String sel, String[] args, String orden) {
        MatrixCursor c = new MatrixCursor(new String[]{ OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE });
        try {
            File f = archivo(getContext(), uri);
            c.addRow(new Object[]{ f.getName(), f.length() });
        } catch (Exception ignored) { }
        return c;
    }

    @Override public String getType(Uri uri) { return "image/jpeg"; }
    @Override public Uri insert(Uri uri, ContentValues v) { return null; }
    @Override public int delete(Uri uri, String s, String[] a) { return 0; }
    @Override public int update(Uri uri, ContentValues v, String s, String[] a) { return 0; }
}
