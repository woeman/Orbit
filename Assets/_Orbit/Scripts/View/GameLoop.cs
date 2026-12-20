using Orbit.Sim;
using Orbit.Sim.Battle;
using UnityEngine;

namespace Orbit.View
{
    /// <summary>
    /// The one MonoBehaviour that advances the game. Each frame it feeds real
    /// elapsed time to the <see cref="SimClock"/>, runs however many fixed
    /// 20 Hz ticks are due (none while paused), then has the presenter draw
    /// the in-between moment. No other Update touches game rules.
    /// </summary>
    public sealed class GameLoop : MonoBehaviour
    {
        public ulong Seed = 19;
        private float _framedAspect;

        public SimClock Clock { get; private set; }
        public BattleSim Battle { get; private set; }
        public BattlePresenter Presenter { get; private set; }
        public OrbitCameraRig Rig { get; private set; }
        public Camera Cam { get; private set; }

        public int Selected => Presenter != null ? Presenter.Selected : -1;
        public bool CanStage => Battle != null && !Clock.HasStarted && Battle.StepIndex == 0 && Clock.Paused;
        public bool CanPlace => CanStage && Presenter.IsolateDeck;
        public string StagingMessage { get; private set; } = "Select a hull. Tap a station.";

        private void Awake()
        {
            // Smooth on phones: render at the display's rate (60, 90 or 120 Hz), no vsync halving.
            QualitySettings.vSyncCount = 0;
            int hz = Mathf.RoundToInt((float)Screen.currentResolution.refreshRateRatio.value);
            Application.targetFrameRate = Mathf.Clamp(hz <= 0 ? 60 : hz, 30, 120);
            Screen.sleepTimeout = SleepTimeout.NeverSleep;

            Clock = new SimClock(BattleTuning.Hz);

            Cam = Camera.main;
            if (Cam == null)
            {
                var camGo = new GameObject("Main Camera") { tag = "MainCamera" };
                Cam = camGo.AddComponent<Camera>();
            }
            Cam.clearFlags = CameraClearFlags.SolidColor;
            Cam.backgroundColor = Placeholders.Void;
            Cam.nearClipPlane = 0.5f; Cam.farClipPlane = 3000f; Cam.fieldOfView = 50f;
            if (!Cam.TryGetComponent(out OrbitCameraRig rig)) rig = Cam.gameObject.AddComponent<OrbitCameraRig>();
            Rig = rig;
            Rig.Cam = Cam;
            Rig.Tapped += OnTap;

            if (FindAnyObjectByType<Light>() == null)
            {
                var sun = new GameObject("Sun").AddComponent<Light>();
                sun.type = LightType.Directional;
                sun.color = new Color(1f, 0.93f, 0.82f);
                sun.intensity = 1.3f;
                sun.transform.rotation = Quaternion.LookRotation(new Vector3(0.9f, -0.25f, 0.35f)); // light from the Saturn side
                RenderSettings.ambientLight = new Color(0.16f, 0.13f, 0.2f);
            }

            Presenter = new GameObject("Battle").AddComponent<BattlePresenter>();
            NewBattle(Seed);
        }

        /// <summary>Start (or restart) the Enceladus fight. Starts paused, like a Stellaris opening.</summary>
        public void NewBattle(ulong seed)
        {
            Seed = seed;
            Battle = new BattleSim(EnceladusScenario.DefaultSetup(seed));
            Presenter.Bind(Battle);
            Clock = new SimClock(BattleTuning.Hz);
            Clock.SetSpeed(0);
            StagingMessage = "Select a hull. Tap a station.";
            Presenter.Render(1f);
            ShowDeck(Deck.Ecliptic);
        }

        private void Update()
        {
            // Wider vertical field in portrait so the moon and the escape edge still fit across.
            Cam.fieldOfView = Cam.aspect < 1f ? 75f : 50f;
            if (Mathf.Abs(_framedAspect - Cam.aspect) > .01f) FrameDeck();
            int n = Clock.Advance(Time.unscaledDeltaTime);
            for (int i = 0; i < n; i++)
            {
                if (!Battle.Step()) { Clock.SetSpeed(0); break; }
            }
            Presenter.Render(Battle.Finished ? 1f : Clock.Alpha);
        }

        private void OnApplicationPause(bool paused)
        {
            if (paused) Clock.SetSpeed(0);   // a phone call or app switch pauses the game
        }

        private void OnTap(Vector2 screen)
        {
            int i = Presenter.Pick(Cam, screen);
            if (i >= 0) { Select(i); return; }
            if (CanPlace && Selected >= 0 && Presenter.PickStation(Cam, screen, out var station))
            {
                StageSelected(station);
                return;
            }
            Select(-1);
        }

        public void Select(int shipIndex)
        {
            Presenter.Selected = shipIndex;
            if (shipIndex >= 0 && !CanStage) Rig.FocusOn(Presenter.ShipPosition(shipIndex));
        }

        /// <summary>Focus the chosen spherical deck using the narrower camera field, including portrait.</summary>
        public void ShowDeck(Deck deck, bool isolate = true)
        {
            Presenter.ShowDeck(deck, isolate);
            Rig.FocusOn(Vector3.zero);
            FrameDeck();
        }

        /// <summary>Landscape HUD reserves a side panel; camera framing uses the remaining live area.</summary>
        public void SetBattleViewport(Rect viewport)
        {
            if (Cam.rect == viewport) return;
            Cam.rect = viewport;
            FrameDeck();
        }

        private void FrameDeck()
        {
            _framedAspect = Cam.aspect;
            float vertical = (Cam.aspect < 1f ? 75f : 50f) * Mathf.Deg2Rad * 0.5f;
            float limiting = Mathf.Min(vertical, Mathf.Atan(Mathf.Tan(vertical) * Cam.aspect));
            float radius = BattleTuning.DeckRadius(Presenter.IsolateDeck ? Presenter.ActiveDeck : Deck.Far).ToFloat();
            Rig.Distance = radius / Mathf.Sin(limiting) * 1.16f;
        }

        public bool StageSelected(Station station)
        {
            if (!CanPlace || Selected < 0) return false;
            station.Order = Battle.Setup.Ships[Selected].Station.Order;
            return RestageSelected(station);
        }

        private bool RestageSelected(Station station)
        {
            int selected = Selected;
            var old = Battle.Setup;
            var setup = new BattleSetup
            {
                Seed = old.Seed, RelayIndex = old.RelayIndex,
                RelayMirrors = old.RelayMirrors, TickGaitModel = old.TickGaitModel,
                Ships = new System.Collections.Generic.List<ShipEntry>(old.Ships),
                PingedTicks = new System.Collections.Generic.List<int>(old.PingedTicks),
            };
            var entry = setup.Ships[selected]; entry.Station = station; setup.Ships[selected] = entry;
            var errors = EnceladusScenario.Validate(setup);
            if (errors.Count > 0) { StagingMessage = errors[0]; return false; }
            Battle = new BattleSim(setup);
            Presenter.Bind(Battle); Presenter.Selected = selected; Presenter.Render(1f);
            StagingMessage = entry.Id + " · " + station.Deck + (station.IsPole ? (station.Lat > 0 ? " · North crown" : " · South crown") : " · station set");
            return true;
        }

        /// <summary>Staging changes initial orders; live orders remain tick-stamped and replayable.</summary>
        public bool OrderSelected(ShipOrder order)
        {
            if (Selected < 0) return false;
            if (CanStage)
            {
                var station = Battle.Setup.Ships[Selected].Station; station.Order = order;
                return RestageSelected(station);
            }
            return Battle.Issue(Selected, order);
        }
    }
}
