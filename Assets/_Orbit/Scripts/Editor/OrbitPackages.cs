using UnityEditor;
using UnityEditor.PackageManager;
using UnityEditor.PackageManager.Requests;
using UnityEngine;

namespace Orbit.EditorTools
{
    /// <summary>
    /// Step 1 of setting up the project on a new machine: install the packages
    /// Orbit needs, at the versions that ship with this Unity editor. Offered
    /// automatically the first time the project opens without URP.
    /// </summary>
    [InitializeOnLoad]
    public static class OrbitPackages
    {
        private static readonly string[] Needed =
        {
            "com.unity.render-pipelines.universal",
            "com.unity.inputsystem",
            "com.unity.test-framework",
        };
        private static AddAndRemoveRequest _req;

        static OrbitPackages()
        {
            EditorApplication.delayCall += () =>
            {
#if !ORBIT_HAS_URP
                if (SessionState.GetBool("Orbit.AskedPackages", false)) return;
                SessionState.SetBool("Orbit.AskedPackages", true);
                if (EditorUtility.DisplayDialog("Orbit setup",
                        "Orbit needs the Universal Render Pipeline, the Input System and the Test Framework. Install them now?\n\nAfterwards run Orbit > 2. Configure for phones.",
                        "Install", "Later"))
                    Install();
#endif
            };
        }

        [MenuItem("Orbit/1. Install packages", priority = 1)]
        public static void Install()
        {
            _req = Client.AddAndRemove(Needed, null);
            EditorApplication.update += Poll;
            Debug.Log("Orbit: installing URP, Input System and Test Framework…");
        }

        private static void Poll()
        {
            if (_req == null || !_req.IsCompleted) return;
            EditorApplication.update -= Poll;
            if (_req.Status == StatusCode.Success) Debug.Log("Orbit: packages installed. Next: Orbit > 2. Configure for phones.");
            else Debug.LogError("Orbit: package install failed: " + _req.Error?.message);
            _req = null;
        }
    }
}
