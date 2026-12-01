// Assinatura das atualizações (usado só pelo build, no PC de quem publica).
//   Assinar.exe gerar <chave-privada.xml> <chave-publica.xml>
//   Assinar.exe assinar <chave-privada.xml> <arquivo> <arquivo.sig>
// A chave privada NUNCA vai para o repositório nem para o instalador; o app leva só a pública
// e recusa qualquer pacote de atualização que não tenha sido assinado com a privada.
using System;
using System.IO;
using System.Security.Cryptography;

static class Assinar
{
    static int Main(string[] a)
    {
        if (a.Length == 3 && a[0] == "gerar")
        {
            using (var rsa = new RSACryptoServiceProvider(3072))
            {
                rsa.PersistKeyInCsp = false;
                Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(a[1])));
                File.WriteAllText(a[1], rsa.ToXmlString(true));
                File.WriteAllText(a[2], rsa.ToXmlString(false));
            }
            return 0;
        }
        if (a.Length == 4 && a[0] == "assinar")
        {
            using (var rsa = new RSACryptoServiceProvider())
            {
                rsa.PersistKeyInCsp = false;
                rsa.FromXmlString(File.ReadAllText(a[1]));
                File.WriteAllBytes(a[3], rsa.SignData(File.ReadAllBytes(a[2]), "SHA256"));
            }
            return 0;
        }
        Console.Error.WriteLine("uso: gerar <priv> <pub> | assinar <priv> <arquivo> <sig>");
        return 2;
    }
}
