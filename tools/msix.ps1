# Crée un paquet MSIX avec l'API de Windows (AppxPackaging.dll) : ni kit de développement, ni certificat.
# Le paquet n'est pas signé ; le Microsoft Store le signe lui-même.
param([Parameter(Mandatory)][string]$Liste, [Parameter(Mandatory)][string]$Manifeste, [Parameter(Mandatory)][string]$Sortie)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System; using System.IO; using System.Runtime.InteropServices; using System.Runtime.InteropServices.ComTypes;
[StructLayout(LayoutKind.Sequential)] public struct Reglages { public int zip32; public IntPtr empreinte; }
[ComImport, Guid("9099e33b-246f-41e4-881a-008eb613f858"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IEcrivain { void AddPayloadFile([MarshalAs(UnmanagedType.LPWStr)] string nom, [MarshalAs(UnmanagedType.LPWStr)] string type, int compression, IStream contenu); void Close(IStream manifeste); }
[ComImport, Guid("beb94909-e451-438b-b5a7-d79e767b75d8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IFabrique { IEcrivain CreatePackageWriter(IStream sortie, ref Reglages r); [return: MarshalAs(UnmanagedType.IUnknown)] object CreatePackageReader(IStream entree); }
public static class Msix {
  [DllImport("shlwapi.dll", CharSet = CharSet.Unicode, PreserveSig = false)] static extern void SHCreateStreamOnFileEx(string f, uint mode, uint attr, bool creer, IStream modele, out IStream s);
  [DllImport("urlmon.dll", CharSet = CharSet.Unicode, PreserveSig = false)] static extern void CreateUri(string u, uint drapeaux, IntPtr r, out IntPtr uri);
  static IStream Lire(string f) { IStream s; SHCreateStreamOnFileEx(f, 0x20, 0, false, null, out s); return s; } // lecture, partagé en lecture
  static IFabrique Fabrique() { return (IFabrique)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("5842a140-ff9f-4166-8f5c-62f5b7b0c781"))); }
  // Une ligne par fichier : nom dans le paquet, type, compression (0 ou 1), chemin sur le disque, séparés par des tabulations
  public static int Creer(string liste, string manifeste, string sortie) {
    IStream s; SHCreateStreamOnFileEx(sortie, 0x1011, 0x80, true, null, out s); // création, écriture, usage exclusif
    var r = new Reglages(); CreateUri("http://www.w3.org/2001/04/xmlenc#sha256", 0, IntPtr.Zero, out r.empreinte); int n = 0;
    try {
      var w = Fabrique().CreatePackageWriter(s, ref r);
      foreach (var l in File.ReadAllLines(liste)) { var c = l.Split('\t'); if (c.Length != 4) continue; var f = Lire(c[3]); try { w.AddPayloadFile(c[0], c[1], int.Parse(c[2]), f); n++; } catch (Exception e) { throw new Exception(c[0] + " : " + e.Message, e); } finally { Marshal.ReleaseComObject(f); } }
      var m = Lire(manifeste); try { w.Close(m); } catch (Exception e) { throw new Exception("manifeste refusé : " + e.Message, e); } finally { Marshal.ReleaseComObject(m); }
      Marshal.ReleaseComObject(w); s.Commit(0);
    } finally { Marshal.Release(r.empreinte); Marshal.ReleaseComObject(s); }
    var v = Lire(sortie); try { Fabrique().CreatePackageReader(v); } finally { Marshal.ReleaseComObject(v); } // relecture : Windows vérifie la structure du paquet
    return n;
  }
}
'@
"$([Msix]::Creer($Liste, $Manifeste, $Sortie)) fichiers"
