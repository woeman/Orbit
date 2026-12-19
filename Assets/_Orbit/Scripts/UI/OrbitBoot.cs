using Orbit.View;
using UnityEngine;

namespace Orbit.UI
{
    /// <summary>
    /// Press Play in any scene (even an empty one) and the Enceladus battle
    /// slice builds itself: camera rig, light, sim loop and HUD. Saves wiring
    /// scenes by hand while the project is code-first.
    /// </summary>
    public static class OrbitBoot
    {
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        private static void Boot()
        {
            if (Object.FindAnyObjectByType<GameLoop>() != null) return;
            var go = new GameObject("Orbit");
            var loop = go.AddComponent<GameLoop>();
            var hud = go.AddComponent<BattleHud>();
            hud.Loop = loop;
        }
    }
}
