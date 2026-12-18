using UnityEngine;
#if ENABLE_INPUT_SYSTEM && !ENABLE_LEGACY_INPUT_MANAGER
using UnityEngine.InputSystem;
#endif

namespace Orbit.View
{
    /// <summary>
    /// One pointer picture per frame, from touch or mouse, through whichever
    /// input backend the project has enabled. Keeps the camera and selection
    /// code free of input-system details.
    /// </summary>
    public struct PointerFrame
    {
        public int TouchCount;              // 0 when using a mouse
        public Vector2 P0, P1;              // first two touches, or the mouse
        public bool PrimaryHeld, PrimaryDown, PrimaryUp;
        public bool SecondaryHeld;          // right or middle mouse: pan
        public float Scroll;                // mouse wheel, + = zoom in
    }

    public static class InputShim
    {
        public static PointerFrame Read()
        {
            var f = new PointerFrame();
#if ENABLE_LEGACY_INPUT_MANAGER
            f.TouchCount = Input.touchCount;
            if (f.TouchCount > 0)
            {
                var t0 = Input.GetTouch(0);
                f.P0 = t0.position;
                f.PrimaryHeld = t0.phase != TouchPhase.Ended && t0.phase != TouchPhase.Canceled;
                f.PrimaryDown = t0.phase == TouchPhase.Began;
                f.PrimaryUp = t0.phase == TouchPhase.Ended;
                if (f.TouchCount > 1) f.P1 = Input.GetTouch(1).position;
            }
            else
            {
                f.P0 = Input.mousePosition;
                f.PrimaryHeld = Input.GetMouseButton(0);
                f.PrimaryDown = Input.GetMouseButtonDown(0);
                f.PrimaryUp = Input.GetMouseButtonUp(0);
                f.SecondaryHeld = Input.GetMouseButton(1) || Input.GetMouseButton(2);
                f.Scroll = Input.mouseScrollDelta.y;
            }
#elif ENABLE_INPUT_SYSTEM
            var ts = Touchscreen.current;
            if (ts != null)
            {
                int n = 0;
                foreach (var t in ts.touches)
                {
                    var ph = t.phase.ReadValue();
                    if (ph == UnityEngine.InputSystem.TouchPhase.None) continue;
                    if (n == 0)
                    {
                        f.P0 = t.position.ReadValue();
                        f.PrimaryHeld = t.press.isPressed;
                        f.PrimaryDown = t.press.wasPressedThisFrame;
                        f.PrimaryUp = t.press.wasReleasedThisFrame;
                    }
                    else if (n == 1) f.P1 = t.position.ReadValue();
                    if (ph != UnityEngine.InputSystem.TouchPhase.Ended && ph != UnityEngine.InputSystem.TouchPhase.Canceled) n++;
                }
                f.TouchCount = n;
            }
            var m = Mouse.current;
            if (f.TouchCount == 0 && m != null && !f.PrimaryUp)
            {
                f.P0 = m.position.ReadValue();
                f.PrimaryHeld = m.leftButton.isPressed;
                f.PrimaryDown = m.leftButton.wasPressedThisFrame;
                f.PrimaryUp = m.leftButton.wasReleasedThisFrame;
                f.SecondaryHeld = m.rightButton.isPressed || m.middleButton.isPressed;
                f.Scroll = m.scroll.ReadValue().y / 120f;
            }
#endif
            return f;
        }
    }
}
