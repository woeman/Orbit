using UnityEngine;

namespace Orbit.View
{
    /// <summary>
    /// Stand-in visuals until ChatGPT's art lands: smooth primitives only (no
    /// cubes), in the palette from the architecture doc.
    /// </summary>
    public static class Placeholders
    {
        public static readonly Color Void = Hex(0x16121b);
        public static readonly Color Teal = Hex(0x2f7274);
        public static readonly Color TealHi = Hex(0x63b4ae);
        public static readonly Color Ochre = Hex(0xcf743a);
        public static readonly Color Magenta = Hex(0x94436e);
        public static readonly Color Violet = Hex(0xbe89ff);
        public static readonly Color Amber = Hex(0xe5aa56);
        public static readonly Color Cream = Hex(0xeadec6);
        public static readonly Color Crimson = Hex(0xd45252);

        public static Color Hex(int rgb) => new Color(((rgb >> 16) & 255) / 255f, ((rgb >> 8) & 255) / 255f, (rgb & 255) / 255f);

        private static Material _line;

        /// <summary>Unlit vertex-colour material for lines (routes, links, echo rings).</summary>
        public static Material LineMaterial
        {
            get
            {
                if (_line != null) return _line;
                _line = Resources.Load<Material>("Orbit/LineMat");
                if (_line == null)
                {
                    var sh = Shader.Find("Sprites/Default") ?? Shader.Find("Universal Render Pipeline/Unlit");
                    _line = new Material(sh);
                }
                return _line;
            }
        }

        public static GameObject Body(PrimitiveType type, string name, Transform parent, Color c, float size, bool collider)
        {
            var go = GameObject.CreatePrimitive(type);
            go.name = name;
            go.transform.SetParent(parent, false);
            go.transform.localScale = Vector3.one * size;
            var r = go.GetComponent<Renderer>();
            r.material.color = c;   // the pipeline's default lit material, tinted
            r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            if (!collider) Object.Destroy(go.GetComponent<Collider>());
            return go;
        }

        public static LineRenderer Line(string name, Transform parent, Color c, float width, bool loop)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var lr = go.AddComponent<LineRenderer>();
            lr.sharedMaterial = LineMaterial;
            lr.startColor = lr.endColor = c;
            lr.startWidth = lr.endWidth = width;
            lr.loop = loop;
            lr.useWorldSpace = true;
            lr.numCapVertices = 2;
            lr.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            lr.receiveShadows = false;
            return lr;
        }

        /// <summary>A circle of n points around centre, in the plane with the given normal.</summary>
        public static void Circle(LineRenderer lr, Vector3 centre, float radius, Vector3 normal, int n = 48)
        {
            Vector3 a = Vector3.Cross(normal, Mathf.Abs(normal.y) < 0.9f ? Vector3.up : Vector3.right).normalized;
            Vector3 b = Vector3.Cross(normal, a);
            lr.positionCount = n;
            for (int i = 0; i < n; i++)
            {
                float t = i * Mathf.PI * 2f / n;
                lr.SetPosition(i, centre + (a * Mathf.Cos(t) + b * Mathf.Sin(t)) * radius);
            }
        }
    }
}
