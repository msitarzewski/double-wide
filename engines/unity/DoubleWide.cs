// Double Wide for Unity: real 3D on an ordinary screen, two pictures side by side, one per eye.
// WRITTEN FROM THE SAME MATHS AS THE TESTED VERSIONS, BUT NOT YET RUN IN UNITY. Please report what you find.
// Put this on your main camera and set nearest to how far the closest thing is from it.
// Hang words in the scene (TextMeshPro, 3D), about nearest away. A screen-space canvas would tear the 3D.
using UnityEngine;

[RequireComponent(typeof(Camera))]
public class DoubleWide : MonoBehaviour
{
    [Tooltip("Distance from the camera to the closest thing")] public float nearest = 5f;
    [Range(0f, 1.4f)] public float depth = 1f;
    [Range(25f, 90f), Tooltip("From one panel to the next. Relaxed eyes manage about 58 at most")] public float stepMm = 50f;
    [Range(1f, 25f)] public float marginMm = 6.8f;
    [Tooltip("For people who cross their eyes instead")] public bool crossed;
    [Tooltip("One ordinary picture")] public bool flat;
    public Color page = new Color(0.05f, 0.10f, 0.09f);

    const float Far = 0.092f, Focus = 1.5f, Tall = 1.95f;
    Camera source; readonly Camera[] eyes = new Camera[2]; int mask;

    void Start()
    {
        source = GetComponent<Camera>(); mask = source.cullingMask;
        for (int i = 0; i < 2; i++)
        {
            eyes[i] = new GameObject(i == 0 ? "Left eye" : "Right eye").AddComponent<Camera>();
            eyes[i].CopyFrom(source); eyes[i].depth = source.depth + 1 + i;
        }
        source.cullingMask = 0; source.clearFlags = CameraClearFlags.SolidColor; source.backgroundColor = page;   // it now only paints the page behind the panels
    }

    void LateUpdate()
    {
        float px = (Screen.dpi > 0 ? Screen.dpi : 110f) / 25.4f, room = Screen.height - 16f;
        float w = flat ? room / Tall : Mathf.Min(stepMm * px, Screen.width / 2f) - marginMm * px, h = Mathf.Min(room, w * Tall);
        float apart = flat ? 0f : w + marginMm * px * (crossed ? 2f : 1f), x0 = (Screen.width - apart - w) / 2f, y0 = (Screen.height - h) / 2f;
        for (int i = 0; i < 2; i++)
        {
            int slot = crossed ? 1 - i : i; Camera eye = eyes[i]; eye.enabled = i == 0 || !flat;
            eye.pixelRect = new Rect(Mathf.Round(x0 + slot * apart), Mathf.Round(y0), Mathf.Round(w), Mathf.Round(h));
            float near = source.nearClipPlane, top = near * Mathf.Tan(source.fieldOfView * Mathf.Deg2Rad / 2f), right = top * w / h;
            float plane = Focus * nearest, gap = Far * depth * plane * 2f * right / near, o = flat ? 0f : (i - 0.5f) * gap, s = o * near / plane;
            eye.transform.SetPositionAndRotation(source.transform.TransformPoint(new Vector3(o, 0f, 0f)), source.transform.rotation);
            eye.cullingMask = mask; eye.projectionMatrix = Matrix4x4.Frustum(-right - s, right - s, -top, top, near, source.farClipPlane);
        }
    }
}
