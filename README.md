# Modell-Weiche

Ein Mod für Claude Code, das dein Kontingent schont und dir zeigt, welches Modell gerade arbeitet.

- **Weiche:** Einfache Fragen und Kleinkram im Chat beantwortet das kleine, günstige Modell (Haiku). Richtige Arbeit – Code schreiben, Dateien ändern, Fehler suchen, planen – bleibt beim Modell, mit dem du die Sitzung gestartet hast. Kurze Zustimmungen wie „ja“ oder „mach weiter“ bleiben beim Modell der vorigen Antwort. In einer Haiku-Antwort werden keine Agenten oder Workflows gestartet.
- **Anzeige in der Statuszeile:** Unten steht immer, wer gerade arbeitet, zum Beispiel `Arbeitet: Opus 5.5 (Chat)` oder `Chat wartet · Im Hintergrund arbeitet: Sonnet 5.5 (Agent)`. Agenten bleiben sichtbar, bis sie fertig sind.
- **Agenten werden nie umgestellt:** Ihr Modell bestimmt weiterhin, wer sie startet. Die Weiche zeigt sie nur an.

## Befehle

| Befehl | Wirkung |
|---|---|
| `/weiche auto` | automatisch entscheiden (Standard) |
| `/weiche klein` | im Chat immer das kleine Modell |
| `/weiche gross` | im Chat immer das Sitzungsmodell |

Hinweis: Jedes Modell hält das Gespräch in einem eigenen Zwischenspeicher. Wechselt die Weiche in einem langen Gespräch oft hin und her, muss jedes Modell den Verlauf neu einlesen; das frisst einen Teil der Ersparnis.

## Installation

In einer Claude-Code-Sitzung im Terminal:

```
/plugin install modell-weiche --marketplace Araween879/claude-modell-weiche
```

Dann `y` drücken, um den Marketplace hinzuzufügen, und mit Enter den Bereich wählen.

Aus einer Shell:

```
claude plugin install modell-weiche --marketplace Araween879/claude-modell-weiche
```

In der Desktop-App (dort läuft `/plugin` nicht): auf **+** neben dem Eingabefeld klicken, dann **Plugins**, **Add marketplace** mit `Araween879/claude-modell-weiche`, dann **Add plugin**.

## Lizenz

MIT
