using System.Collections.Generic;
using Orbit.Sim;
using Orbit.Sim.Battle;
using Orbit.View;
using UnityEngine;

namespace Orbit.UI
{
    /// <summary>
    /// Review HUD built on the skeleton's existing IMGUI surface. One thumb can
    /// stage a formation, choose a deck and pause/re-order without leaving combat.
    /// Production UI Toolkit migration is intentionally a separate change.
    /// </summary>
    public sealed class BattleHud : MonoBehaviour
    {
        public GameLoop Loop;
        private float _scale = 1f;
        private GUIStyle _box, _btn, _btnOn, _label, _small;
        private readonly List<Rect> _hudRects = new List<Rect>();
        private Vector2 _landscapeScroll;
        private bool _inScroll;

        private void Start() { if (Loop != null) Loop.Rig.IsOverHud = IsOverHud; }
        private bool IsOverHud(Vector2 screenPos)
        {
            var p = new Vector2(screenPos.x, Screen.height - screenPos.y) / _scale;
            foreach (var r in _hudRects) if (r.Contains(p)) return true;
            return false;
        }
        private static Texture2D MakeTex(Color c) { var t = new Texture2D(1, 1); t.SetPixel(0, 0, c); t.Apply(); return t; }
        private void Styles()
        {
            if (_box != null) return;
            _box = new GUIStyle(GUI.skin.box) { normal = { background = MakeTex(new Color(.07f, .055f, .09f, .9f)), textColor = Placeholders.Cream } };
            _btn = new GUIStyle(GUI.skin.button) { fontSize = 14, normal = { textColor = Placeholders.Amber }, hover = { textColor = Placeholders.Cream } };
            _btnOn = new GUIStyle(_btn) { normal = { textColor = Placeholders.Void, background = MakeTex(Placeholders.Amber) } };
            _label = new GUIStyle(GUI.skin.label) { fontSize = 17, normal = { textColor = Placeholders.Cream }, wordWrap = true };
            _small = new GUIStyle(_label) { fontSize = 13, normal = { textColor = Placeholders.Amber } };
        }
        private void Panel(Rect r) { if (!_inScroll) _hudRects.Add(r); GUI.Box(r, GUIContent.none, _box); }
        private bool Button(Rect r, string label, bool active = false) => GUI.Button(r, label, active ? _btnOn : _btn);

        private void OnGUI()
        {
            if (Loop == null || Loop.Battle == null) return;
            Styles();
            bool portrait = Screen.height > Screen.width;
            _scale = portrait ? Mathf.Max(1f, Screen.width / 390f) : Mathf.Max(1f, Mathf.Min(Screen.width / 1100f, Screen.height / 720f));
            var savedMatrix = GUI.matrix;
            GUI.matrix = Matrix4x4.Scale(new Vector3(_scale, _scale, 1f));
            float w = Screen.width / _scale, h = Screen.height / _scale;
            Rect safe = Screen.safeArea;
            float top = (Screen.height - safe.yMax) / _scale + 10f, bottom = safe.yMin / _scale + 10f;
            float width = portrait ? w - 20f : Mathf.Min(420f, w - 20f), x = (w - width) * .5f;
            var sim = Loop.Battle; var clock = Loop.Clock;
            _hudRects.Clear();
            if (portrait)
            {
                Loop.SetBattleViewport(new Rect(0, 0, 1, 1));
            }
            else
            {
                // A scrolling side panel keeps every control accessible on short landscape phones.
                // The 3D camera renders only to its left, so controls never cover the orbital cage.
                width = Mathf.Min(340f, Mathf.Max(290f, w * .4f));
                float safeRight = (Screen.width - safe.xMax) / _scale;
                x = w - width - safeRight - 10f;
                var side = new Rect(x, top, width, h - top - bottom);
                _hudRects.Add(side);
                Loop.SetBattleViewport(new Rect(0f, 0f, Mathf.Clamp01((x - 10f) / w), 1f));
                float contentH = sim.Finished ? 502f : Loop.Selected >= 0 ? (Loop.CanStage ? 434f : 384f) : 276f;
                _landscapeScroll = GUI.BeginScrollView(side, _landscapeScroll, new Rect(0f, 0f, width - 18f, contentH));
                _inScroll = true;
                x = 0f; top = 0f; width -= 18f;
            }

            Panel(new Rect(x, top, width, 88));
            GUI.Label(new Rect(x + 10, top + 5, width - 20, 25), portrait ? "ORBIT / ENCELADUS" : "ORBIT", _label);
            string timer = "T+" + (BattleTuning.Dt * sim.StepIndex) + "s";
            GUI.Label(new Rect(x + width - 105, top + 6, 95, 24), timer, _small);
            float cell = (width - 32f) / 4f;
            if (Button(new Rect(x + 10, top + 34, cell, 44), clock.Paused ? "Play" : "Pause", clock.Paused) && !sim.Finished) clock.TogglePause();
            for (int i = 1; i <= 3; i++)
                if (Button(new Rect(x + 10 + i * (cell + 4), top + 34, cell, 44), SimClock.Speeds[i] + "×", clock.SpeedIndex == i) && !sim.Finished) clock.SetSpeed(i);

            float deckY = top + 94;
            Panel(new Rect(x, deckY, width, 58));
            cell = (width - 36f) / 5f;
            string[] labels = { "Sub", "Eclip.", "High", "Far" };
            for (int i = 0; i < StagingGrid.Decks.Length; i++)
            {
                Deck deck = StagingGrid.Decks[i];
                if (Button(new Rect(x + 10 + i * (cell + 4), deckY + 7, cell, 44), labels[i], Loop.Presenter.IsolateDeck && Loop.Presenter.ActiveDeck == deck)) Loop.ShowDeck(deck);
            }
            if (Button(new Rect(x + 10 + 4 * (cell + 4), deckY + 7, cell, 44), "All", !Loop.Presenter.IsolateDeck)) Loop.ShowDeck(Loop.Presenter.ActiveDeck, false);

            float fleetY = portrait ? h - bottom - 60f : top + 206f;
            Panel(new Rect(x, fleetY, width, 60));
            cell = (width - 20f - (sim.Ships.Count - 1) * 4f) / sim.Ships.Count;
            for (int i = 0; i < sim.Ships.Count; i++)
                if (Button(new Rect(x + 10 + i * (cell + 4), fleetY + 8, cell, 44), sim.Ships[i].Id + (sim.Ships[i].Dead ? " ×" : ""), Loop.Selected == i)) Loop.Select(i);

            float infoY = deckY + 64;
            GUI.Label(new Rect(x + 6, infoY, width - 12, 42), Loop.CanStage
                ? (Loop.Presenter.IsolateDeck ? Loop.StagingMessage : "All decks · choose one deck to place")
                : clock.Paused ? "Paused · orders apply on resume" : "Stop both scouts escaping", _small);
            if (portrait && !Loop.CanStage && sim.Events.Count > 0)
            {
                string last = sim.Events[sim.Events.Count - 1].Text;
                GUI.Label(new Rect(portrait ? x + 6 : 15, portrait ? infoY + 38 : top + 8, portrait ? width - 12 : 230, 65), last, _small);
            }

            if (Loop.Selected >= 0 && !sim.Finished)
            {
                var ship = sim.Ships[Loop.Selected];
                float cardH = Loop.CanStage ? 152f : 102f, cardY = portrait ? fleetY - cardH - 6f : fleetY + 66f;
                Panel(new Rect(x, cardY, width, cardH));
                string link = ship.Class == HullClass.OpticalLink ? (sim.IsOpticalLinkClear(Loop.Selected) ? " · link clear" : " · moon blocks link") : "";
                GUI.Label(new Rect(x + 10, cardY + 7, width - 20, 38), ship.Id + " · hull " + ship.Hp + "/" + ship.Spec.Hp + link, _small);
                ShipOrder[] orders = ship.Class == HullClass.OpticalLink
                    ? new[] { ShipOrder.Hold, ShipOrder.FlankNorth, ShipOrder.FlankSouth, ShipOrder.Intercept }
                    : new[] { ShipOrder.Hold, ShipOrder.FlankNorth, ShipOrder.FlankSouth };
                string[] orderLabels = { "Hold", "North", "South", "Intercept" };
                cell = (width - 20f - (orders.Length - 1) * 4f) / orders.Length;
                for (int i = 0; i < orders.Length; i++)
                    if (Button(new Rect(x + 10 + i * (cell + 4), cardY + 47, cell, 44), orderLabels[i], ship.Order == orders[i])) Loop.OrderSelected(orders[i]);
                if (Loop.CanStage)
                {
                    cell = (width - 24f) / 2f;
                    bool savedEnabled = GUI.enabled; GUI.enabled = savedEnabled && Loop.CanPlace;
                    if (Button(new Rect(x + 10, cardY + 98, cell, 44), "North crown")) Loop.StageSelected(new Station(0, 90, Loop.Presenter.ActiveDeck, ShipOrder.Hold));
                    if (Button(new Rect(x + 14 + cell, cardY + 98, cell, 44), "South crown")) Loop.StageSelected(new Station(0, -90, Loop.Presenter.ActiveDeck, ShipOrder.Hold));
                    GUI.enabled = savedEnabled;
                }
            }

            if (sim.Finished)
            {
                var result = sim.Outcome;
                float y = portrait ? Mathf.Max(infoY + 42, h * .5f - 100f) : fleetY + 66f;
                Panel(new Rect(x, y, width, 220));
                GUI.Label(new Rect(x + 16, y + 16, width - 32, 48), result.ZeroTrace ? "Signal contained" : "Signal lost", _label);
                GUI.Label(new Rect(x + 16, y + 62, width - 32, 72), result.Kills + " destroyed · " + result.Escapes + " escaped\n" + result.Losses + " hulls lost · salvage +" + result.Salvage, _small);
                cell = (width - 36) / 2;
                if (Button(new Rect(x + 16, y + 158, cell, 48), "Restage")) Loop.NewBattle(Loop.Seed);
                if (Button(new Rect(x + 20 + cell, y + 158, cell, 48), "New seed")) Loop.NewBattle(Loop.Seed + 1);
            }
            if (!portrait) { GUI.EndScrollView(); _inScroll = false; }
            GUI.matrix = savedMatrix;
        }
    }
}
