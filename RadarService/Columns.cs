using System.Linq;
namespace RadarFM;

// Campos lidos de cada jogador. Key = nome no JSON; Path = caminho na árvore do FM.
public static class Columns
{
    public record Col(string Key, string Path, bool Number);

    static Col T(string key, string path) => new(key, path, false);
    static Col N(string key, string path) => new(key, path, true);
    // Métricas do jogador vêm como referência dinâmica: o número fica em .PropertyValue
    static Col P(string field) => new(field, field + ".PropertyValue", true);

    // Atributos (só para os elencos: o meu e o do adversário). Escala 1–20.
    public static readonly string[] AttrNames =
    {
        "Corners", "Crossing", "Dribbling", "Finishing", "FirstTouch", "FreeKicks", "Heading", "LongShots", "LongThrows",
        "Marking", "Passing", "PenaltyTaking", "Tackling", "Technique",
        "Aggression", "Anticipation", "Bravery", "Composure", "Concentration", "Decisions", "Determination", "Flair",
        "Leadership", "Movement", "Positioning", "Teamwork", "Vision", "WorkRate",
        "Acceleration", "Agility", "Balance", "JumpingReach", "NaturalFitness", "Pace", "Stamina", "Strength",
        "AerialReach", "CommandOfArea", "Communication", "Eccentricity", "Handling", "Kicking", "OneOnOnes",
        "Reflexes", "RushingOut", "TendencyToPunch", "Throwing",
    };
    public static readonly Col[] Attr;
    public static readonly Col[] Team;
    static Columns()
    {
        Attr = AttrNames.Select(a => new Col("a" + a, "Attribute" + a + ".PropertyValue", false)).ToArray(); // texto: "14" ou faixa "10-16"
        Team = Full.Concat(Attr).Concat(Fit).ToArray();
        Loan = LoanInfo.Concat(Attr).ToArray();
    }

    // Forma física e carga (só elencos). Valores do próprio FM.
    public static readonly Col[] Fit =
    {
        T("wageText", "ContextContractWeeklyWage"),     // texto do salário na moeda do jogador (lido do dicionário)
        T("bestRole", "BestRole"),                      // melhor função com a bola, pelo próprio FM
        T("bestOop", "BestOOPRole"),                    // melhor função sem a bola
        N("cond", "Condition"),                         // condição física, 0–100 %
        T("condText", "ConditionString"),
        N("sharp", "Sharpness"),                        // ritmo de jogo, 0–100 %
        T("sharpText", "SharpnessStatusDescription"),
        N("fatigue", "Fatigue"),                        // desgaste acumulado (valor interno; negativo = descansado)
        N("load", "MatchLoad"),                         // jogos nos últimos 14 dias
        T("loadText", "MatchLoadDescription"),
        N("injRisk", "InjuryRisk"),
        N("injRiskLevel", "InjuryRiskLevel"),
        T("injReason", "InjuryRiskFactorReason"),
        T("injured", "IsInjured"),
        T("injury", "CurrentInjury.InjuryDescription"),
        N("injDays", "CurrentInjury.InjuryReturnDays"),
        T("holiday", "IsOnHoliday"),
    };

    // Complemento de uma base já lida: clube, liga e contrato atuais (sem reler as estatísticas).
    public static readonly Col[] Enrich =
    {
        N("uid", "UniqueId"),
        T("isPlayer", "IsPlayer"),
        T("club", "Club.Name"),
        N("clubUid", "Club.UniqueId"),
        T("division", "Division.Name"),
        N("divUid", "Division.UniqueId"),
        N("age", "Age"),
        N("wage", "ContextContractWeeklyWage.PropertyValue"),
        T("contractEnd", "FullContract.EndDateShortText"),
        N("value", "TransferValueRange.SortValue"),
        T("valueText", "TransferValueRange.TransferValueRangeString"),
    };

    // Empréstimo (sob pedido, para candidatos): quem é, situação de empréstimo e de transferência no FM,
    // reputação do clube dele e os atributos (o nível 1–20 sai da mesma conta do seu elenco).
    public static readonly Col[] LoanInfo =
    {
        T("name", "Name"), N("age", "Age"), N("uid", "UniqueId"), T("pos", "BestPositionShortString"), T("role", "BestRole"),
        T("club", "Club.Name"), N("clubUid", "Club.UniqueId"), N("clubRep", "Club.Reputation"), T("division", "Division.Name"), N("divUid", "Division.UniqueId"),
        T("nation", "Nation.Name"), N("reputation", "Reputation"), N("wage", "ContextContractWeeklyWage.PropertyValue"), T("wageText", "ContextContractWeeklyWage"),
        T("contractEnd", "FullContract.EndDateShortText"), N("value", "TransferValueRange.SortValue"), T("valueText", "TransferValueRange.TransferValueRangeString"),
        N("minutes", "Minutes.PropertyValue"), T("loan", "LoanStatusDetails"), T("transfer", "TransferStatusDetails"),
    };
    public static readonly Col[] Loan;

    // Fase 1 (todo mundo): decide se vale ler o resto.
    public static readonly Col[] Light =
    {
        T("isPlayer", "IsPlayer"),
        N("minutes", "Minutes.PropertyValue"),
        // releitura incremental: quem não jogou, não trocou de clube e tem o mesmo salário reaproveita a linha salva
        N("clubUid", "Club.UniqueId"),
        N("wage", "ContextContractWeeklyWage.PropertyValue"),
    };

    // Fase 2 (jogadores com minutos na temporada).
    public static readonly Col[] Full =
    {
        T("name", "Name"),
        N("age", "Age"),
        N("uid", "UniqueId"),
        T("pos", "BestPositionShortString"),
        T("role", "BestRole"),
        T("club", "Club.Name"),
        N("clubUid", "Club.UniqueId"),
        T("division", "Division.Name"),
        N("divUid", "Division.UniqueId"),
        T("nation", "Nation.Name"),
        N("reputation", "Reputation"),
        N("wage", "ContextContractWeeklyWage.PropertyValue"),
        T("contractEnd", "FullContract.EndDateShortText"),
        N("value", "TransferValueRange.SortValue"),
        T("valueText", "TransferValueRange.TransferValueRangeString"),
        N("minutes", "Minutes.PropertyValue"),
        N("apps", "SeasonStatsCombinedRow.Appearances"),
        N("rating", "SeasonStatsCombinedRow.AverageRating"),
        N("goals", "SeasonStatsCombinedRow.Goals"),
        N("assists", "SeasonStatsCombinedRow.Assists"),
        P("NonPenaltyExpectedGoalsPer90"),
        P("ExpectedGoalsPer90"),
        P("ExpectedAssistsPer90"),
        P("GoalsPer90"),
        P("ShotsPer90"),
        P("ShotsOnTargetPer90"),
        P("ExpectedGoalsPerShot"),
        P("KeyPassesPer90"),
        P("ChancesCreatedPer90"),
        P("ProgressivePassesPer90"),
        P("PassCompletionPercentage"),
        P("DribblesMadePer90"),
        P("CrossesCompletedPer90"),
        P("PressuresCompletedPer90"),
        P("TacklesCompletedPer90"),
        P("TackleCompletionPercentage"),
        P("InterceptionsPer90"),
        P("PossessionWonPer90"),
        P("PossessionLostPer90"),
        P("HeadersCompletedPer90"),
        P("HeaderCompletionPercentage"),
        P("ClearancesPer90"),
        P("BlocksPer90"),
        P("DistanceRanPer90"),
        P("SprintsPer90"),
        P("ExpectedGoalsPreventedPer90"),
        P("TotalExpectedSavePercentage"),
        P("GoalMistakes"),
    };
}
