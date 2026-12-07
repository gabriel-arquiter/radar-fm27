using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Text.RegularExpressions;
using Il2CppInterop.Runtime;
using SI.Bindable;

namespace RadarFM;

// Acesso à árvore de dados do FM27 (a mesma que a interface do jogo usa).
// Tudo aqui só pode ser chamado na thread principal do jogo.
public class Fm
{
    readonly Bindings B;
    readonly Bindings.ValueChangedCallback cb;
    readonly MethodInfo bindM, getM, unbindM, setM, makeKeyM, removeM;
    readonly ConstructorInfo spanCtor;
    readonly object nodeFlags, setFlags;
    readonly MethodInfo createPersonTv;
    readonly object[] one = new object[1];

    public Fm(Bindings b)
    {
        B = b;
        cb = DelegateSupport.ConvertDelegate<Bindings.ValueChangedCallback>(new Action<Bindings.Key, SI.Core.TypedValue>((k, v) => { }));
        bindM = M("Bind", p => p.Length == 3 && IsSpan(p[0]));
        getM = M("Get", p => p.Length == 1 && IsSpan(p[0]));
        unbindM = M("Unbind", p => p.Length == 2 && IsSpan(p[0]));
        setM = M("Set", p => p.Length == 4 && IsSpan(p[0]));
        makeKeyM = M("MakeKey", p => p.Length == 1 && IsSpan(p[0]));
        removeM = M("Remove", p => p.Length == 1 && p[0].ParameterType.IsByRef && !IsSpan(p[0]));
        var probe = new Il2CppInterop.Runtime.InteropTypes.Arrays.Il2CppStructArray<char>(1);
        spanCtor = getM.GetParameters()[0].ParameterType.GetConstructors()
            .First(c => c.GetParameters().Length == 1 && c.GetParameters()[0].ParameterType.IsInstanceOfType(probe));
        nodeFlags = Activator.CreateInstance(setM.GetParameters()[2].ParameterType);
        setFlags = Activator.CreateInstance(setM.GetParameters()[3].ParameterType);
        createPersonTv = typeof(SI.Core.TypedValue).GetMethods()
            .First(m => m.Name == "Create" && m.IsGenericMethod && m.GetParameters().Length == 1)
            .MakeGenericMethod(typeof(FM.UI.PersonReference));
    }

    static MethodInfo M(string name, Func<ParameterInfo[], bool> pred) =>
        typeof(Bindings).GetMethods().First(m => m.Name == name && !m.IsGenericMethod && pred(m.GetParameters()));
    static bool IsSpan(ParameterInfo p) => p.ParameterType.FullName.Replace("&", "").StartsWith("Il2CppSystem.ReadOnlySpan");

    // Montar o caminho no formato do jogo (array IL2CPP + span) custa mais que a própria chamada.
    // Os lotes reaproveitam os mesmos nomes de nó, então os caminhos se repetem: guarda prontos.
    // O array fica junto no cache para não ser coletado enquanto o span aponta para ele.
    readonly Dictionary<string, (object arr, object span)> spans = new();
    object Span(string s)
    {
        if (spans.TryGetValue(s, out var c)) return c.span;
        var arr = new Il2CppInterop.Runtime.InteropTypes.Arrays.Il2CppStructArray<char>(s.ToCharArray());
        var span = spanCtor.Invoke(new object[] { arr });
        if (spans.Count > 40000) spans.Clear();
        spans[s] = (arr, span);
        return span;
    }

    public void Bind(string path) => bindM.Invoke(B, new object[] { Span(path), B.Cast<Il2CppSystem.Object>(), cb });
    // Todos os leitores usam o mesmo callback: o Unbind de um leitor desliga o caminho para todos. Caminhos fixos
    // (que o Radar vigia o tempo todo, como a data da última partida) ficam de fora: antes, o leitor de partidas
    // desligava a data ao terminar e o Radar só percebia uma partida por sessão do FM.
    readonly HashSet<string> pinned = new();
    public void Pin(string path) { pinned.Add(path); Bind(path); }
    public void Unbind(string path) { if (pinned.Contains(path)) return; try { unbindM.Invoke(B, new object[] { Span(path), cb }); } catch { } }
    public void Set(string path, SI.Core.TypedValue v) => setM.Invoke(B, new object[] { Span(path), v, nodeFlags, setFlags });
    public void Remove(string path)
    {
        try
        {
            var key = makeKeyM.Invoke(B, new[] { Span(path) });
            removeM.Invoke(B, new[] { key });
        }
        catch { }
    }

    // Valor inteiro/texto/booleano no formato do jogo (para Set). Usado pela aplicação do treino.
    MethodInfo createInt, createStr, createBool;
    public SI.Core.TypedValue Make(object v)
    {
        MethodInfo gen(Type t) => typeof(SI.Core.TypedValue).GetMethods().First(m => m.Name == "Create" && m.IsGenericMethod && m.GetParameters().Length == 1).MakeGenericMethod(t);
        createInt ??= gen(typeof(int)); createBool ??= gen(typeof(bool));
        if (v is int i) return (SI.Core.TypedValue)createInt.Invoke(null, new object[] { i });
        if (v is bool b) return (SI.Core.TypedValue)createBool.Invoke(null, new object[] { b });
        throw new ArgumentException("tipo não suportado");
    }

    public SI.Core.TypedValue Get(string path)
    {
        try { return getM.Invoke(B, new[] { Span(path) }) as SI.Core.TypedValue; } catch { return null; }
    }

    public string Text(string path)
    {
        var v = Get(path);
        if (v == null || v.IsNull) return "";
        try { return Clean(v.AsString() ?? ""); } catch { return ""; }
    }

    public Il2CppSystem.Collections.Generic.List<SI.Core.TypedValue> List(string path) =>
        Get(path)?.Get()?.TryCast<Il2CppSystem.Collections.Generic.List<SI.Core.TypedValue>>();

    // Pessoa pelo índice interno do FM (o "dref" é 0x01000000 | índice).
    public SI.Core.TypedValue Person(int index)
    {
        var pairs = new Il2CppSystem.Collections.Generic.List<SI.Interop.InteropReference.Pair>();
        pairs.Add(new SI.Interop.InteropReference.Pair(0x31313020, 28));        // "110 "
        pairs.Add(new SI.Interop.InteropReference.Pair(0x47756964, GameGuid));  // "Guid"
        pairs.Add(new SI.Interop.InteropReference.Pair(0x64726566, 0x01000000 | index)); // "dref"
        one[0] = new FM.UI.PersonReference(pairs);
        return (SI.Core.TypedValue)createPersonTv.Invoke(null, one);
    }

    // O caminho inverso: o índice interno de uma pessoa que veio numa lista do jogo (-1 se não for pessoa).
    public static int IndexOf(SI.Core.TypedValue v)
    {
        try
        {
            var ids = v?.Get()?.TryCast<SI.Interop.InteropReference>()?.m_id;
            if (ids != null) for (int i = 0; i < ids.Count; i++) if (ids[i].ID == 0x64726566 && (ids[i].Value >> 24) == 1) return ids[i].Value & 0xFFFFFF;
        }
        catch { }
        return -1;
    }

    // Guid da partida carregada; lido de uma referência real (o técnico humano).
    public int GameGuid = 0;
    public bool DetectGuid()
    {
        var v = Get("game.GameCurrentManager")?.Get()?.TryCast<SI.Interop.InteropReference>();
        var ids = v?.m_id;
        if (ids == null) return false;
        for (int i = 0; i < ids.Count; i++)
            if (ids[i].ID == 0x47756964) { GameGuid = ids[i].Value; return true; }
        return false;
    }

    // Textos com dados embutidos chegam como \x01<base64>\x02Texto visível\x01.
    static readonly Regex Embedded = new("\u0001[^\u0002]*\u0002");
    public static string Clean(string s) => string.IsNullOrEmpty(s) ? s : Embedded.Replace(s, "").Replace("\u0001", "");
}
