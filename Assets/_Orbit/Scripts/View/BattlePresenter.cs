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
        private readonly Dictionary<Deck, GameObject> _deckRoots = new Dictionary<Deck, GameObject>();
        public Deck ActiveDeck { get; private set; } = Deck.Ecliptic;
        public bool IsolateDeck { get; private set; } = true;

        public int Selected { get; set; } = -1;

        public static Vector3 ToV3(FixVec3 p) => new Vector3(p.X.ToFloat(), p.Y.ToFloat(), p.Z.ToFloat());

        public void Bind(BattleSim sim)
        {
            for (int i = transform.childCount - 1; i >= 0; i--) Destroy(transform.GetChild(i).gameObject);
            _ships.Clear(); _routes.Clear(); _shipByCollider.Clear(); _beams.Clear(); _deckRoots.Clear();
            _sim = sim;
            Selected = -1;
            BuildScenery();

            for (int i = 0; i < sim.Ships.Count; i++)
            {
                var s = sim.Ships[i];
                bool optical = s.Class == HullClass.OpticalLink;
                var body = CreateUnmannedHull(s.Id, optical);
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

            foreach (Deck d in StagingGrid.Decks) BuildDeck(d);
            ShowDeck(ActiveDeck, IsolateDeck);
            var edge = new Color(Placeholders.Magenta.r, Placeholders.Magenta.g, Placeholders.Magenta.b, 0.35f);
            Placeholders.Circle(Placeholders.Line("Escape edge", transform, edge, 0.3f, true), Vector3.zero, BattleTuning.EscapeR.ToFloat(), Vector3.up, 96);
        }

        private GameObject CreateUnmannedHull(string id, bool optical)
        {
            var root = new GameObject(id);
            root.transform.SetParent(transform, false);
            root.AddComponent<SphereCollider>().radius = 2.4f;
            Color paint = optical ? Placeholders.TealHi : Placeholders.Teal;
            void Part(PrimitiveType type, string name, Vector3 scale, Vector3 p, Color colour)
            {
                var part = Placeholders.Body(type, name, root.transform, colour, 1f, false);
                part.transform.localPosition = p;
                part.transform.localScale = scale;
                if (type == PrimitiveType.Cylinder) part.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
            }
            // Automated pressure vessels, radiators and sensor optics. No cabin, canopy or windows.
            Part(PrimitiveType.Cylinder, "Instrument bus", new Vector3(1.25f, 1.65f, 1.25f), Vector3.zero, paint);
            Part(PrimitiveType.Sphere, "Closed nose", new Vector3(1.24f, 1.24f, 0.72f), new Vector3(0f, 0f, 1.65f), Placeholders.Cream);
            Part(PrimitiveType.Cylinder, "Optical sensor", new Vector3(0.46f, 0.09f, 0.46f), new Vector3(0f, 0f, 2.03f), Placeholders.Void);
            for (int side = -1; side <= 1; side += 2)
            {
                Part(PrimitiveType.Capsule, "Foil tank", new Vector3(0.72f, 0.72f, 1.8f), new Vector3(side * 1.1f, 0f, -0.25f), Placeholders.Ochre);
                Part(PrimitiveType.Sphere, "Radiator", new Vector3(1.9f, 0.12f, 1.5f), new Vector3(side * 1.9f, -0.25f, 0.1f), Placeholders.Teal);
                Part(PrimitiveType.Cylinder, "Engine bell", new Vector3(0.5f, 0.32f, 0.5f), new Vector3(side * 0.65f, 0f, -1.8f), Placeholders.Void);
            }
            if (optical) root.transform.localScale = Vector3.one * 0.82f;
            return root;
        }

        private void BuildDeck(Deck deck)
        {
            var root = new GameObject("Cage " + deck); root.transform.SetParent(transform, false);
            _deckRoots.Add(deck, root);
            float r = BattleTuning.DeckRadius(deck).ToFloat();
            var faint = new Color(Placeholders.Amber.r, Placeholders.Amber.g, Placeholders.Amber.b, 0.22f);
            foreach (int lat in new[] { -75, -45, -15, 15, 45, 75 })
            {
                float a = lat * Mathf.Deg2Rad;
                var ring = Placeholders.Line("Latitude " + lat, root.transform, faint, 0.07f, true);
                if (Mathf.Abs(lat) == 75)
                {
                    ring.positionCount = 8;
                    for (int i = 0; i < 8; i++) ring.SetPosition(i, ToV3(FixMath.Sph(Fix.Ratio(i * 90 + 45, 2), lat, BattleTuning.DeckRadius(deck))));
                }
                else Placeholders.Circle(ring, new Vector3(0f, Mathf.Sin(a) * r, 0f), Mathf.Cos(a) * r, Vector3.up, 64);
            }
            foreach (int lon in BattleTuning.Lons)
            {
                var line = Placeholders.Line("Longitude " + lon, root.transform, faint, 0.07f, false);
                line.positionCount = 31;
                for (int i = 0; i <= 30; i++) line.SetPosition(i, ToV3(FixMath.Sph(Fix.Ratio(lon * 2 + 45, 2), -75 + i * 5, BattleTuning.DeckRadius(deck))));
            }
            foreach (var station in StagingGrid.Stations(deck))
            {
                var p = ToV3(station.Position);
                var marker = Placeholders.Line(station.IsPole ? (station.Lat > 0 ? "North crown" : "South crown") : "Station", root.transform,
                    station.IsPole ? Placeholders.TealHi : Placeholders.Amber, station.IsPole ? 0.18f : 0.1f, true);
                Placeholders.Circle(marker, p, station.IsPole ? 1.1f : 0.33f, p.normalized, station.IsPole ? 8 : 12);
            }
        }

        public void ShowDeck(Deck deck, bool isolate = true)
        {
            ActiveDeck = deck; IsolateDeck = isolate;
            foreach (var pair in _deckRoots) pair.Value.SetActive(!isolate || pair.Key == deck);
        }

        private static bool CameraCanSee(Camera cam, Vector3 world)
        {
            if (cam.WorldToScreenPoint(world).z <= 0f) return false;
            Vector3 a = cam.transform.position, d = world - a;
            float t = Mathf.Clamp01(-Vector3.Dot(a, d) / Mathf.Max(d.sqrMagnitude, 0.0001f));
            return (a + d * t).sqrMagnitude >= Mathf.Pow(BattleTuning.MoonR.ToFloat(), 2f);
        }

        /// <summary>Screen-space snapping gives a >=44-pixel target independent of tiny drawn cells.</summary>
        public bool PickStation(Camera cam, Vector2 screen, out Station station)
        {
            station = default;
            float radius = 28f * Mathf.Max(1f, Mathf.Min(Screen.width, Screen.height) / 390f);
            float nearest = radius * radius; bool found = false;
            foreach (var candidate in StagingGrid.Stations(ActiveDeck))
            {
                Vector3 world = ToV3(candidate.Position);
                if (!CameraCanSee(cam, world)) continue;
                Vector2 p = cam.WorldToScreenPoint(world);
                float d = (p - screen).sqrMagnitude;
                if (d > nearest) continue;
                nearest = d; station = candidate; found = true;
            }
            return found;
        }

        /// <summary>Nearest visible ship under a generous touch target, never a far-side hull through the moon.</summary>
        public int Pick(Camera cam, Vector2 screen)
        {
            int picked = -1;
            float radius = 28f * Mathf.Max(1f, Mathf.Min(Screen.width, Screen.height) / 390f);
            float nearest = radius * radius;
            for (int i = 0; i < _ships.Count; i++)
            {
                if (_sim.Ships[i].Dead || !CameraCanSee(cam, _ships[i].position)) continue;
                Vector2 p = cam.WorldToScreenPoint(_ships[i].position);
                float d = (p - screen).sqrMagnitude;
                if (d > nearest) continue;
                nearest = d; picked = i;
            }
            return picked;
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
                if (vel.sqrMagnitude > 0.01f) t.localRotation = Quaternion.LookRotation(vel);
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
                beam.startColor = beam.endColor = _sim.IsOpticalLinkClear(i) ? Placeholders.Amber : Placeholders.Crimson;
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
