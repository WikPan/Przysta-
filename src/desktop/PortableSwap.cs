// Compiled with the Windows .NET Framework compiler. No shell or elevation.
using System;
using System.IO;
using System.Diagnostics;
using System.Threading;
using System.Security.Cryptography;
using System.Windows.Forms;

class PortableSwap {
    static string Hash(string file) {
        using (var stream = File.OpenRead(file))
        using (var sha = SHA256.Create())
            return BitConverter.ToString(sha.ComputeHash(stream)).Replace("-", "").ToLowerInvariant();
    }
    static void Check(bool ok) {
        if (!ok) throw new InvalidOperationException("Nie można potwierdzić plików aktualizacji.");
    }
    static Process Run(string exe, string args) {
        var info = new ProcessStartInfo(exe, args) {
            UseShellExecute = false, WorkingDirectory = Path.GetDirectoryName(exe)
        };
        info.EnvironmentVariables.Remove("PORTABLE_EXECUTABLE_FILE");
        info.EnvironmentVariables.Remove("PORTABLE_EXECUTABLE_DIR");
        info.EnvironmentVariables.Remove("PORTABLE_EXECUTABLE_APP_FILENAME");
        return Process.Start(info);
    }
    static int Main(string[] a) {
        bool committed = false;
        string folder = AppDomain.CurrentDomain.BaseDirectory;
        string backup = Path.Combine(folder,"Przystan-poprzednia.exe");
        string target = "";
        bool swapped = false;
        try {
            var launcher = Process.GetProcessById(int.Parse(a[0]));
            target = launcher.MainModule.FileName;
            string source = Path.Combine(folder, a[2]);
            Check(string.Equals(target,a[1],StringComparison.OrdinalIgnoreCase)
                && Path.GetFileName(a[2]) == a[2]
                && string.Equals(Path.GetDirectoryName(target),Directory.GetParent(folder.TrimEnd('\\')).FullName,StringComparison.OrdinalIgnoreCase)
                && !File.Exists(backup));
            string original = Hash(target);
            Check(Hash(source) == a[3]);
            Console.WriteLine("READY");
            Console.Out.Flush();
            if (Console.ReadLine() != "GO") return 2;
            Console.WriteLine("WAITING");
            Console.Out.Flush();
            committed = true;
            Check(launcher.WaitForExit(90000));
            Check(Hash(target) == original && Hash(source) == a[3]);
            for(int i=0;;i++) {
                try { File.Replace(source,target,backup); break; }
                catch(IOException) { if(i>=30 || File.Exists(backup))throw; Thread.Sleep(250); }
            }
            swapped = true;
            Check(Hash(target) == a[3]);
            var child = Run(target,a[4]);
            // Never replace a live executable. A deliberate close after startup is normal.
            if (child.WaitForExit(60000) && !File.Exists(Path.Combine(folder,"started")) && child.ExitCode != 0)
                throw new Exception("Nowa wersja zakończyła pracę przed uruchomieniem.");
            return 0;
        } catch(Exception e) {
            if (!committed) return 1;
            string message = "Aktualizacja nie powiodła się. " + e.Message;
            try {
                if (swapped) File.Replace(backup,target,null);
                else if (!File.Exists(target) && File.Exists(backup)) File.Move(backup,target);
                message += "\nOtwórz poprzednią wersję z dotychczasowego miejsca.";
            } catch { message += "\nKopia poprzedniej wersji: " + backup; }
            MessageBox.Show(message,"Przystań",MessageBoxButtons.OK,MessageBoxIcon.Warning);
            return 1;
        }
    }
}
