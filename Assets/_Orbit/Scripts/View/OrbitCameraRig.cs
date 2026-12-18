using System;
using UnityEngine;

namespace Orbit.View
{
    /// <summary>
    /// Stellaris-style free camera for a phone: one finger orbits around the
    /// focus, two fingers pinch to zoom and drag to pan. Mouse: left drag
    /// orbits, right or middle drag pans, wheel zooms. All motion is smoothed
    /// so it feels steady at 60 or 120 fps. A short tap is reported through
    /// <see cref="Tapped"/> for selection.
    /// </summary>
    public sealed class OrbitCameraRig : MonoBehaviour
    {
        public Camera Cam;
        public Vector3 Focus = Vector3.zero;
        public float Yaw = 35f, Pitch = 28f, Distance = 120f;
        public float MinDistance = 22f, MaxDistance = 600f;
        public float OrbitDegreesPerScreen = 220f;
        public float Smoothing = 12f;

        /// <summary>Screen position of a tap (short press without a drag).</summary>
        public event Action<Vector2> Tapped;

        /// <summary>Return true for screen points the HUD owns, so gestures there are ignored.</summary>
        public Func<Vector2, bool> IsOverHud = _ => false;

        private float _yaw, _pitch, _dist;
        private Vector3 _focus;
        private Vector2 _last0, _pressPos;
        private float _lastPinch, _pressTime;
        private int _lastCount;
        private bool _gesture, _moved;

        private void Start()
        {
            _yaw = Yaw; _pitch = Pitch; _dist = Distance; _focus = Focus;
            Apply();
        }

        private void LateUpdate()
        {
            var f = InputShim.Read();
            float scale = 1f / Mathf.Max(1, Mathf.Min(Screen.width, Screen.height));
            int count = f.TouchCount > 0 ? f.TouchCount : (f.PrimaryHeld || f.SecondaryHeld ? 1 : 0);

            if (f.PrimaryDown && !IsOverHud(f.P0))
            {
                _gesture = true; _moved = false; _pressPos = f.P0; _pressTime = Time.unscaledTime;
                _last0 = f.P0;
            }
            if (f.PrimaryUp && _gesture && !_moved && Time.unscaledTime - _pressTime < 0.4f) Tapped?.Invoke(f.P0);
            if (!f.PrimaryHeld && !f.SecondaryHeld) { _gesture = false; count = 0; }
            if (f.SecondaryHeld && !_gesture && !IsOverHud(f.P0)) { _gesture = true; _moved = true; _last0 = f.P0; }

            if (_gesture)
            {
                if (count != _lastCount) { _last0 = count >= 2 ? (f.P0 + f.P1) * 0.5f : f.P0; _lastPinch = (f.P0 - f.P1).magnitude; }
                if (count >= 2)
                {
                    Vector2 mid = (f.P0 + f.P1) * 0.5f;
                    float pinch = (f.P0 - f.P1).magnitude;
                    if (_lastPinch > 1f && pinch > 1f) Distance *= _lastPinch / pinch;
                    Pan((mid - _last0) * scale);
                    _last0 = mid; _lastPinch = pinch; _moved = true;
                }
                else if (count == 1)
                {
                    Vector2 d = f.P0 - _last0;
                    if ((f.P0 - _pressPos).magnitude > 12f) _moved = true;
                    if (_moved)
                    {
                        if (f.SecondaryHeld) Pan(d * scale);
                        else
                        {
                            Yaw += d.x * scale * OrbitDegreesPerScreen;
                            Pitch -= d.y * scale * OrbitDegreesPerScreen;
                        }
                    }
                    _last0 = f.P0;
                }
            }
            _lastCount = count;

            if (Mathf.Abs(f.Scroll) > 0.01f && !IsOverHud(f.P0)) Distance *= Mathf.Pow(0.88f, f.Scroll);
            Pitch = Mathf.Clamp(Pitch, -85f, 85f);
            Distance = Mathf.Clamp(Distance, MinDistance, MaxDistance);

            float k = 1f - Mathf.Exp(-Smoothing * Time.unscaledDeltaTime);
            _yaw = Mathf.LerpAngle(_yaw, Yaw, k);
            _pitch = Mathf.Lerp(_pitch, Pitch, k);
            _dist = Mathf.Lerp(_dist, Distance, k);
            _focus = Vector3.Lerp(_focus, Focus, k);
            Apply();
        }

        private void Pan(Vector2 screenFraction)
        {
            if (Cam == null) return;
            float worldPerScreen = 2f * Distance * Mathf.Tan(Cam.fieldOfView * 0.5f * Mathf.Deg2Rad);
            Vector3 right = Cam.transform.right, up = Cam.transform.up;
            Focus -= (right * screenFraction.x + up * screenFraction.y) * worldPerScreen;
            Focus = Vector3.ClampMagnitude(Focus, 300f);
        }

        private void Apply()
        {
            var rot = Quaternion.Euler(_pitch, _yaw, 0f);
            transform.SetPositionAndRotation(_focus + rot * new Vector3(0f, 0f, -_dist), rot);
        }

        /// <summary>Glide the focus to a point (e.g. a selected ship).</summary>
        public void FocusOn(Vector3 p) => Focus = p;
    }
}
