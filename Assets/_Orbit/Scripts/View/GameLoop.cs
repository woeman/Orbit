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

        public SimClock Clock { get; private set; }
        public BattleSim Battle { get; private set; }
        public BattlePresenter Presenter { get; private set; }
        public OrbitCameraRig Rig { get; private set; }
        public Camera Cam { get; private set; }

        public int Selected => Presenter != null ? Presenter.Selected : -1;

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
            Clock.SetSpeed(0);
            Presenter.Render(1f);
        }

        private void Update()
        {
            // Wider vertical field in portrait so the moon and the escape edge still fit across.
            Cam.fieldOfView = Cam.aspect < 1f ? 75f : 50f;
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
            Select(i);
        }

        public void Select(int shipIndex)
        {
            Presenter.Selected = shipIndex;
            if (shipIndex >= 0) Rig.FocusOn(Presenter.ShipPosition(shipIndex));
        }

        /// <summary>Order the selected ship. Works while paused; applies at the next tick.</summary>
        public bool OrderSelected(ShipOrder order) => Selected >= 0 && Battle.Issue(Selected, order);
    }
}
