using System.Runtime.CompilerServices;

// Hidden simulation values (Cosmic Attention) are internal. Only tests and the
// headless checker may read them; the view and UI assemblies cannot.
[assembly: InternalsVisibleTo("Orbit.Tests")]
[assembly: InternalsVisibleTo("Orbit.SimCheck")]
