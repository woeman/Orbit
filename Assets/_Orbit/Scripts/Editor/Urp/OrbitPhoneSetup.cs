using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace Orbit.EditorTools
{
    /// <summary>
    /// Step 2: point the project at a mobile URP asset, set phone player
    /// settings (IL2CPP, ARM64, landscape), create the line material the
    /// placeholders use, and a Battle scene in the build. Safe to run again.
    /// </summary>
    public static class OrbitPhoneSetup
    {
        private const string SettingsDir = "Assets/_Orbit/Settings";
        private const string ResourcesDir = "Assets/_Orbit/Resources/Orbit";
        private const string ScenePath = "Assets/_Orbit/Scenes/Battle.unity";

        [MenuItem("Orbit/2. Configure for phones", priority = 2)]
        public static void Configure()
        {
            Directory.CreateDirectory(SettingsDir);
            Directory.CreateDirectory(ResourcesDir);

            // URP asset tuned for phones: MSAA 4x (cheap on tile GPUs), no HDR, short shadows.
            var urpPath = SettingsDir + "/OrbitMobileURP.asset";
            var urp = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(urpPath);
            if (urp == null)
            {
                var rd = ScriptableObject.CreateInstance<UniversalRendererData>();
                AssetDatabase.CreateAsset(rd, SettingsDir + "/OrbitMobileRenderer.asset");
                urp = UniversalRenderPipelineAsset.Create(rd);
                AssetDatabase.CreateAsset(urp, urpPath);
            }
            urp.msaaSampleCount = 4;
            urp.supportsHDR = false;
            urp.renderScale = 1f;
            urp.shadowDistance = 150f;
            EditorUtility.SetDirty(urp);
            GraphicsSettings.defaultRenderPipeline = urp;
            QualitySettings.renderPipeline = urp;

            // Unlit vertex-colour material for routes, beams and echo rings.
            var linePath = ResourcesDir + "/LineMat.mat";
            if (AssetDatabase.LoadAssetAtPath<Material>(linePath) == null)
                AssetDatabase.CreateAsset(new Material(Shader.Find("Sprites/Default")), linePath);

            // Phones: IL2CPP, ARM64, portrait for one-thumb play (Will, 18 Dec 2026).
            // Desktop: a resizable landscape window. The HUD lays itself out by aspect.
            PlayerSettings.productName = "Orbit";
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.Android, ScriptingImplementation.IL2CPP);
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.iOS, ScriptingImplementation.IL2CPP);
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.Portrait;   // iOS and Android only
            PlayerSettings.fullScreenMode = FullScreenMode.Windowed;               // desktop
            PlayerSettings.defaultScreenWidth = 1600;
            PlayerSettings.defaultScreenHeight = 900;
            PlayerSettings.resizableWindow = true;

            // An empty Battle scene: OrbitBoot builds the slice when it plays.
            if (!File.Exists(ScenePath))
            {
                Directory.CreateDirectory(Path.GetDirectoryName(ScenePath));
                var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
                EditorSceneManager.SaveScene(scene, ScenePath);
            }
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };

            AssetDatabase.SaveAssets();
            Debug.Log("Orbit: configured for phones. Open Assets/_Orbit/Scenes/Battle.unity and press Play.");
        }
    }
}
