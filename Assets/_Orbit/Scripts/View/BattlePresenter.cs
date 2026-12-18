using System.Collections.Generic;
using Orbit.Sim;
using Orbit.Sim.Battle;
using UnityEngine;

namespace Orbit.View
{
    /// <summary>
    /// Draws a running <see cref="BattleSim"/> in 3D space around Enceladus.
    /// Reads only the sim's public read model: ship states and Tick views
    /// (echo or contact), never hidden truth. Positions are interpolated
    /// between the last two 20 Hz ticks, so motion is smooth at any frame rate.
    /// </summary>
    public sealed class BattlePresenter : MonoBehaviour
    {
        private BattleSim _sim;
        private readonly List<Transform> _ships = new List<Transform>();
        private readonly List<LineRenderer> _routes = new List<LineRenderer>();
        private readonly Dictionary<Collider, int> _shipByCollider = new Dictionary<Collider, int>();
        private readonly List<LineRenderer> _beams = new List<LineRenderer>();
        private Transform[] _tickBodies;
        private LineRenderer[][] _tickEchoes;
        private LineRenderer[] _cloud;
        private LineRenderer _selectRing;

        public int Selected { get; set; } = -1;

        public static Vector3 ToV3(FixVec3 p) => new Vector3(p.X.ToFloat(), p.Y.ToFloat(), p.Z.ToFloat());

        public void Bind(BattleSim sim)
        {
            for (int i = transform.childCount - 1; i >= 0; i--) Destroy(transform.GetChild(i).gameObject);
            _ships.Clear(); _routes.Clear(); _shipByCollider.Clear(); _beams.Clear();
            _sim = sim;
            Selected = -1;
            BuildScenery();

            for (int i = 0; i < sim.Ships.Count; i++)
            {
                var s = sim.Ships[i];
                bool optical = s.Class == HullClass.OpticalLink;
                var body = Placeholders.Body(PrimitiveType.Capsule, s.Id, transform, optical ? Placeholders.TealHi : Placeholders.Teal, optical ? 2.0f : 2.6f, true);
                body.transform.localScale = new Vector3(1.2f, 2.0f, 1.2f) * (optical ? 0.9f : 1.1f);
                _shipByCollider[body.GetComponent<Collider>()] = i;
                _ships.Add(body.transform);
                var route = Placeholders.Line(s.Id + " route", transform, new Color(Placeholders.Amber.r, Placeholders.Amber.g, Placeholders.Amber.b, 0.45f), 0.25f, false);
                _routes.Add(route);
                _beams.Add(optical ? Placeholders.Line(s.Id + " beam", transform, Placeholders.Amber, 0.18f, false) : null);
            }

            _tickBodies = new Transform[sim.TickCount];
            _tickEchoes = new LineRenderer[sim.TickCount][];
            for (int i = 0; i < sim.TickCount; i++)
            {
                _tickBodies[i] = Placeholders.Body(PrimitiveType.Sphere, "Tick " + EnceladusScenario.TickName(i), transform, Placeholders.Crimson, 2.2f, false).transform;
                _tickEchoes[i] = EchoRings("Tick echo " + i, Placeholders.Magenta);
            }
            _cloud = EchoRings("Deduction echo", Placeholders.Violet);
            _selectRing = Placeholders.Line("Selection", transform, Placeholders.Amber, 0.2f, true);
        }

        private LineRenderer[] EchoRings(string name, Color c)
        {
            var rings = new LineRenderer[3];
            for (int k = 0; k < 3; k++) rings[k] = Placeholders.Line(name + " " + k, transform, c, 0.22f, true);
            return rings;
        }

        private static void SetRings(LineRenderer[] rings, bool on, Vector3 c, float r)
        {
            for (int k = 0; k < 3; k++)
            {
                rings[k].enabled = on;
                if (!on) continue;
                Placeholders.Circle(rings[k], c, r, k == 0 ? Vector3.up : k == 1 ? Vector3.right : Vector3.forward, 40);
            }
        }

        private void BuildScenery()
        {
            var moon = Placeholders.Body(PrimitiveType.Sphere, "Enceladus", transform, Placeholders.Cream, BattleTuning.MoonR.ToFloat() * 2f, false);
            moon.transform.localPosition = Vector3.zero;
            var saturn = Placeholders.Body(PrimitiveType.Sphere, "Saturn (distant)", transform, Placeholders.Ochre, 260f, false);
            saturn.transform.localPosition = new Vector3(-900f, 40f, 0f);
            var dock = Placeholders.Body(PrimitiveType.Sphere, "Dock", transform, Placeholders.Amber, 1.6f, false);
            dock.transform.localPosition = ToV3(BattleTuning.Dock);
            var buoy = Placeholders.Body(PrimitiveType.Sphere, "Saturn buoy", transform, Placeholders.Amber, 3f, false);
            buoy.transform.localPosition = ToV3(BattleTuning.Buoy);

            var faint = new Color(Placeholders.Amber.r, Placeholders.Amber.g, Placeholders.Amber.b, 0.25f);
            foreach (Deck d in new[] { Deck.Sub, Deck.Ecliptic, Deck.High })
                Placeholders.Circle(Placeholders.Line("Deck " + d, transform, faint, 0.15f, true), Vector3.zero, BattleTuning.DeckRadius(d).ToFloat(), Vector3.up, 64);
            var edge = new Color(Placeholders.Magenta.r, Placeholders.Magenta.g, Placeholders.Magenta.b, 0.35f);
            Placeholders.Circle(Placeholders.Line("Escape edge", transform, edge, 0.3f, true), Vector3.zero, BattleTuning.EscapeR.ToFloat(), Vector3.up, 96);
        }

        /// <summary>Which ship (index) a screen tap hit, or -1.</summary>
        public int Pick(Camera cam, Vector2 screen)
        {
            var ray = cam.ScreenPointToRay(screen);
            if (Physics.SphereCast(ray, 1.5f, out var hit, 2000f) && _shipByCollider.TryGetValue(hit.collider, out int i)) return i;
            return -1;
        }

        public Vector3 ShipPosition(int i) => _ships[i].position;

        /// <summary>Draw the sim between its previous and current tick (alpha 0..1).</summary>
        public void Render(float alpha)
        {
            if (_sim == null) return;
            var relay = _sim.Ships[_sim.Setup.RelayIndex];
            Vector3 relayPos = Vector3.zero;

            for (int i = 0; i < _sim.Ships.Count; i++)
            {
                var s = _sim.Ships[i];
                var t = _ships[i];
                t.gameObject.SetActive(!s.Dead);
                Vector3 prev = ToV3(s.PrevPosition), cur = ToV3(s.Position);
                Vector3 p = Vector3.LerpUnclamped(prev, cur, alpha);
                t.localPosition = p;
                Vector3 vel = ToV3(s.Velocity);
                if (vel.sqrMagnitude > 0.01f) t.localRotation = Quaternion.LookRotation(vel) * Quaternion.Euler(90f, 0f, 0f);
                if (s == relay) relayPos = p;

                var route = _routes[i];
                var planned = s.PlannedRoute;
                route.enabled = !s.Dead && planned != null && planned.Count > 1 && (i == Selected || _sim.StepIndex == 0);
                if (route.enabled)
                {
                    route.positionCount = planned.Count;
                    for (int k = 0; k < planned.Count; k++) route.SetPosition(k, ToV3(planned[k]));
                }
            }
            for (int i = 0; i < _sim.Ships.Count; i++)
            {
                var beam = _beams[i];
                if (beam == null) continue;
                var s = _sim.Ships[i];
                beam.enabled = !s.Dead;
                if (!beam.enabled) continue;
                beam.positionCount = 2;
                beam.SetPosition(0, _ships[i].position);
                beam.SetPosition(1, relayPos);
                beam.startColor = beam.endColor = s.Linked ? Placeholders.Amber : Placeholders.Crimson;
            }

            bool anyKnown = false;
            for (int i = 0; i < _sim.TickCount; i++)
            {
                var v = _sim.GetTickView(i, out var prevPos);
                bool contact = v.Visibility == TickVisibility.Contact;
                _tickBodies[i].gameObject.SetActive(contact);
                if (contact)
                {
                    _tickBodies[i].localPosition = Vector3.LerpUnclamped(ToV3(prevPos), ToV3(v.Position), alpha);
                    _tickBodies[i].GetComponent<Renderer>().material.color = v.Fleeing ? Placeholders.Violet : Placeholders.Crimson;
                }
                SetRings(_tickEchoes[i], v.Visibility == TickVisibility.Echo, ToV3(v.Position), v.Radius.ToFloat());
                if (v.Visibility != TickVisibility.Unknown) anyKnown = true;
            }
            // Before anything is seen, show the buoy's deduction cloud: "two Ticks, somewhere in here".
            SetRings(_cloud, !anyKnown && !_sim.Finished, ToV3(_sim.DeductionEchoCentre), _sim.DeductionEchoRadius.ToFloat());

            _selectRing.enabled = Selected >= 0 && !_sim.Ships[Selected].Dead;
            if (_selectRing.enabled)
            {
                var cam = Camera.main;
                Vector3 n = cam != null ? (cam.transform.position - _ships[Selected].position).normalized : Vector3.up;
                Placeholders.Circle(_selectRing, _ships[Selected].position, 3.2f, n, 32);
            }
        }
    }
}
