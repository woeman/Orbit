using System.Collections.Generic;
using Orbit.Sim;
using Orbit.Sim.Battle;
using Orbit.View;
using UnityEngine;

namespace Orbit.UI
{
    /// <summary>
    /// First-pass phone HUD in IMGUI: pause and speed (Stellaris-style), the
    /// fleet list, orders for the selected hull, the battle log and the
    /// debrief. It reads only public sim state; Cosmic Attention is not
    /// reachable from here by design. To be replaced by the UI Toolkit CRT HUD.
    /// </summary>
    public sealed class BattleHud : MonoBehaviour
    {
        public GameLoop Loop;

        private float _scale = 1f;
        private GUIStyle _box, _btn, _btnOn, _label, _small;
        private readonly List<Rect> _hudRects = new List<Rect>();   // in scaled GUI space

        private void Start()
        {
            if (Loop != null) Loop.Rig.IsOverHud = IsOverHud;
        }

        private bool IsOverHud(Vector2 screenPos)
        {
            // Input is bottom-up pixels; IMGUI is top-down and scaled.
            var p = new Vector2(screenPos.x, Screen.height - screenPos.y) / _scale;
            foreach (var r in _hudRects) if (r.Contains(p)) return true;
            return false;
        }

        private void Styles()
        {
            if (_box != null) return;
            var tex = new Texture2D(1, 1); tex.SetPixel(0, 0, new Color(0.07f, 0.055f, 0.09f, 0.82f)); tex.Apply();
            _box = new GUIStyle(GUI.skin.box) { normal = { background = tex, textColor = Placeholders.Cream }, padding = new RectOffset(10, 10, 8, 8) };
            _btn = new GUIStyle(GUI.skin.button) { fontSize = 20, normal = { textColor = Placeholders.Amber }, hover = { textColor = Placeholders.Cream } };
            _btnOn = new GUIStyle(_btn) { normal = { textColor = Placeholders.Void, background = MakeTex(Placeholders.Amber) } };
            _label = new GUIStyle(GUI.skin.label) { fontSize = 20, normal = { textColor = Placeholders.Cream }, wordWrap = true };
            _small = new GUIStyle(_label) { fontSize = 16, normal = { textColor = Placeholders.Amber } };
        }

        private static Texture2D MakeTex(Color c) { var t = new Texture2D(1, 1); t.SetPixel(0, 0, c); t.Apply(); return t; }

        private void OnGUI()
        {
            if (Loop == null || Loop.Battle == null) return;
            Styles();
            _scale = Mathf.Max(1f, Mathf.Min(Screen.width, Screen.height) / 720f);
            GUI.matrix = Matrix4x4.Scale(new Vector3(_scale, _scale, 1f));
            float w = Screen.width / _scale, h = Screen.height / _scale;
            // Keep clear of the notch and home bar.
            var safe = Screen.safeArea;
            float safeTop = (Screen.height - safe.yMax) / _scale, safeBottom = safe.yMin / _scale;
            bool portrait = h > w;   // phones: portrait, one thumb; desktop: landscape
            _hudRects.Clear();
            var sim = Loop.Battle;
            var clock = Loop.Clock;

            // Top bar: time controls
            var top = portrait ? new Rect(10, 10 + safeTop, w - 20, 64) : new Rect(w * 0.5f - 280, 10, 560, 64);
            _hudRects.Add(top);
            GUILayout.BeginArea(top, _box);
            GUILayout.BeginHorizontal();
            if (GUILayout.Button(clock.Paused ? "▶  Play" : "❚❚  Pause", _btn, GUILayout.Width(130), GUILayout.Height(44)) && !sim.Finished) clock.TogglePause();
            for (int i = 1; i < SimClock.Speeds.Length; i++)
                if (GUILayout.Button(SimClock.Speeds[i] + "×", clock.SpeedIndex == i ? _btnOn : _btn, GUILayout.Width(64), GUILayout.Height(44)) && !sim.Finished)
                    clock.SetSpeed(i);
            GUILayout.Label($"  T+{(BattleTuning.Dt * sim.StepIndex)} s{(clock.Paused && !sim.Finished ? "   PAUSED" : "")}", _label, GUILayout.Height(44));
            GUILayout.EndHorizontal();
            GUILayout.EndArea();

            // Left: fleet list (big targets for thumbs)
            // Fleet: a column on the left in landscape, a row in the thumb zone in portrait.
            var left = portrait ? new Rect(10, h - 74 - safeBottom, w - 20, 64) : new Rect(10, 84, 190, 44 * sim.Ships.Count + 24);
            _hudRects.Add(left);
            GUILayout.BeginArea(left, _box);
            if (portrait) GUILayout.BeginHorizontal();
            for (int i = 0; i < sim.Ships.Count; i++)
            {
                var s = sim.Ships[i];
                string tag = s.Dead ? "  lost" : s.Class == HullClass.OpticalLink && !s.Linked ? "  no link" : "";
                if (GUILayout.Button(portrait ? s.Id + (s.Dead ? " ✕" : "") : s.Id + tag, Loop.Selected == i ? _btnOn : _btn, GUILayout.Height(portrait ? 44 : 40))) Loop.Select(Loop.Selected == i ? -1 : i);
            }
            if (portrait) GUILayout.EndHorizontal();
            GUILayout.EndArea();

            // Bottom: selected hull's orders
            if (Loop.Selected >= 0 && !sim.Finished)
            {
                var s = sim.Ships[Loop.Selected];
                var bottom = portrait ? new Rect(10, h - 74 - safeBottom - 128, w - 20, 120) : new Rect(w * 0.5f - 330, h - 130, 660, 120);
                _hudRects.Add(bottom);
                GUILayout.BeginArea(bottom, _box);
                string hull = s.Class == HullClass.OpticalLink ? "OpticalLink" : "TapeHull";
                GUILayout.Label($"{s.Id} · {hull} · hull {s.Hp}/{s.Spec.Hp}{(s.Class == HullClass.OpticalLink ? (s.Linked ? " · link holding" : " · link broken") : "")} · order: {BattleSim.OrderName(s.Order)}", _small);
                GUILayout.BeginHorizontal();
                OrderButton("Hold", ShipOrder.Hold, s);
                OrderButton("Flank north", ShipOrder.FlankNorth, s);
                OrderButton("Flank south", ShipOrder.FlankSouth, s);
                if (s.Class == HullClass.OpticalLink) OrderButton("Intercept", ShipOrder.Intercept, s);
                GUILayout.EndHorizontal();
                GUILayout.EndArea();
            }

            // Right: battle log
            var log = portrait ? new Rect(10, 84 + safeTop, w - 20, 150) : new Rect(w - 370, 84, 360, 230);
            _hudRects.Add(log);
            GUILayout.BeginArea(log, _box);
            int from = Mathf.Max(0, sim.Events.Count - (portrait ? 3 : 6));
            if (sim.Events.Count == 0) GUILayout.Label("Saturn buoy: two faint echoes inbound toward Enceladus. Type matches Tick. Press Play, or pause any time to give orders.", _small);
            for (int i = from; i < sim.Events.Count; i++)
                GUILayout.Label($"{sim.Events[i].Seconds}s  {sim.Events[i].Text}", _small);
            GUILayout.EndArea();

            // Debrief
            if (sim.Finished)
            {
                var o = sim.Outcome;
                var r = portrait ? new Rect(10, h * 0.5f - 170, w - 20, 340) : new Rect(w * 0.5f - 300, h * 0.5f - 150, 600, 300);
                _hudRects.Add(r);
                GUILayout.BeginArea(r, _box);
                GUILayout.Label($"Battle at Enceladus: {o.Kills} destroyed, {o.Escapes} lost at the edge, {o.Losses} hulls lost. Salvage +{o.Salvage} M.", _label);
                GUILayout.Label(o.ZeroTrace
                    ? "Zero trace. That proves the signal stopped here. It does not prove nobody heard."
                    : "Something left with what it saw. Whether anything received it is not something a buoy can measure.", _label);
                GUILayout.Label($"Hive routes: {string.Join(", ", o.TickRoutes)}. Research unlocked: {o.Research}.", _small);
                GUILayout.FlexibleSpace();
                GUILayout.BeginHorizontal();
                if (GUILayout.Button("Restage, same seed", _btn, GUILayout.Height(48))) Loop.NewBattle(Loop.Seed);
                if (GUILayout.Button("New seed", _btn, GUILayout.Height(48))) Loop.NewBattle(Loop.Seed + 1);
                GUILayout.EndHorizontal();
                GUILayout.EndArea();
            }
        }

        private void OrderButton(string label, ShipOrder order, BattleSim.Ship s)
        {
            if (GUILayout.Button(label, s.Order == order ? _btnOn : _btn, GUILayout.Height(52))) Loop.OrderSelected(order);
        }
    }
}
