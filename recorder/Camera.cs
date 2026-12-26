// The camera beside the screen: a file of its own (so it can be moved, resized and cut in the editor) and a small live picture
// of yourself on the screen, which does not appear in the recording.
using System.Diagnostics; using System.IO; using System.Text.RegularExpressions; using System.Windows; using System.Windows.Controls; using System.Windows.Input; using System.Windows.Media; using System.Windows.Media.Imaging; using System.Windows.Threading;
sealed class Camera {
  const int PW = 320, PH = 180; static readonly double Freq = Stopwatch.Frequency; static double Now => Stopwatch.GetTimestamp() / Freq; static readonly string Test = Environment.GetEnvironmentVariable("NQ_TEST_CAM"); static readonly bool Fake = !string.IsNullOrEmpty(Test);   // tests: a test picture (or what the test says), the real camera stays off
  public readonly string File; public string Error; public double Zero = double.MaxValue; public int W, H, Seen; Process p; string log = ""; volatile bool closing; Window w; WriteableBitmap pic; readonly byte[] frame = new byte[PW * PH * 4]; int busy;
  static readonly Regex Pts = new(@"pts_time:\s*([\d.]+).*? s:(\d+)x(\d+)", RegexOptions.Compiled), Mode = new(@"(?:vcodec=(\w+)|pixel_format=(\w+)).*?min s=(\d+)x(\d+) fps=([\d.]+) max s=(\d+)x(\d+) fps=([\d.]+)", RegexOptions.Compiled);
  public Camera(string file) { File = file; }
  static Process Start(List<string> a, bool pipe) { var i = new ProcessStartInfo("ffmpeg") { RedirectStandardError = true, RedirectStandardInput = true, RedirectStandardOutput = pipe, CreateNoWindow = true, UseShellExecute = false }; foreach (var s in a) i.ArgumentList.Add(s); return Process.Start(i); }
  /// The best the camera offers: up to 1080p, at 24 pictures a second or more.
  static string[] Best(string name) {
    if (Fake) return Test != "1" ? Test.Split('|') : new[] { "-re", "-f", "lavfi", "-i", "testsrc2=size=1280x720:rate=30" }; var go = new List<string> { "-hide_banner", "-f", "dshow", "-list_options", "true", "-i", "video=" + name }; (long px, double fps, string[] a) best = (0, 0, null);
    try { using var q = Start(go, false); var all = q.StandardError.ReadToEnd(); q.WaitForExit(4000); foreach (Match m in Mode.Matches(all)) { int x = int.Parse(m.Groups[6].Value), y = int.Parse(m.Groups[7].Value); double f = Math.Min(30, double.Parse(m.Groups[8].Value)); long px = (long)x * y; if (y > 1080 || x > 1920 || f < 24 || x < y) continue; if (px > best.px || px == best.px && m.Groups[1].Success && !best.a.Contains("-vcodec")) best = (px, f, (m.Groups[1].Success ? new[] { "-vcodec", m.Groups[1].Value } : new[] { "-pixel_format", m.Groups[2].Value }).Concat(new[] { "-video_size", $"{x}x{y}", "-framerate", f.ToString("0.##") }).ToArray()); } } catch { }
    return new[] { "-f", "dshow", "-rtbufsize", "200M" }.Concat(best.a ?? Array.Empty<string>()).Concat(new[] { "-i", "video=" + name }).ToArray();
  }
  /// Starts it; false when no picture came. Tried with the graphics chip first, then without.
  public async Task<bool> Open(string name, N.Mon mon, bool show) {
    var src = await Task.Run(() => Best(name)); if (show) Bubble(mon);
    foreach (var enc in new[] { "qsv", "x264" }) {
      log = ""; Seen = 0; Zero = double.MaxValue; var a = new List<string> { "-hide_banner", "-nostats", "-y" }; a.AddRange(src); a.AddRange(new[] { "-filter_complex", $"[0:v]setpts=PTS-STARTPTS,showinfo=checksum=0,split[a][b];[a]fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2:out_color_matrix=bt709:out_range=tv,format={(enc == "qsv" ? "nv12" : "yuv420p")},setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv[v];[b]fps=15,scale={PW}:{PH}:force_original_aspect_ratio=increase,crop={PW}:{PH},format=bgra[s]", "-map", "[v]" });
      a.AddRange(enc == "qsv" ? new[] { "-c:v", "h264_qsv", "-preset", "veryfast", "-global_quality", "21", "-bf", "0" } : new[] { "-c:v", "libx264", "-preset", "ultrafast", "-crf", "19" }); a.AddRange(new[] { "-g", "15", File, "-map", "[s]", "-f", "rawvideo", "pipe:1" }); var q = p = Start(a, true);
      new Thread(() => { string l; while ((l = q.StandardError.ReadLine()) != null) { double at = Now; if (l.Contains("pts_time")) { var m = Pts.Match(l); if (m.Success && q == p) { double z = at - double.Parse(m.Groups[1].Value); if (z < Zero && Seen < 300) Zero = z; if (Seen++ == 0) { W = int.Parse(m.Groups[2].Value) / 2 * 2; H = int.Parse(m.Groups[3].Value) / 2 * 2; } } } else if (!l.Contains("showinfo")) log = (log + "\n" + l)[Math.Max(0, log.Length - 2000)..]; } }) { IsBackground = true, Priority = ThreadPriority.AboveNormal }.Start();
      new Thread(() => { var b = new byte[frame.Length]; try { var s = q.StandardOutput.BaseStream; while (true) { int n = 0; while (n < b.Length) { int k = s.Read(b, n, b.Length - n); if (k <= 0) return; n += k; } if (w == null || Interlocked.Exchange(ref busy, 1) == 1) continue; Buffer.BlockCopy(b, 0, frame, 0, b.Length); w.Dispatcher.InvokeAsync(() => { try { pic?.WritePixels(new Int32Rect(0, 0, PW, PH), frame, PW * 4, 0); } finally { busy = 0; } }, DispatcherPriority.Render); } } catch { } }) { IsBackground = true }.Start();
      for (var t = Stopwatch.StartNew(); Seen < 3 && !q.HasExited && t.Elapsed.TotalSeconds < 9;) await Task.Delay(30); if (Seen >= 3 && !q.HasExited) return true; try { q.Kill(); } catch { }
    }
    Error = log.Contains("already in use", StringComparison.OrdinalIgnoreCase) || log.Contains("Could not run graph") ? "The camera is in use by another program." : "The camera gave no picture."; Close(); return false;
  }
  public bool Died => p is { HasExited: true } && !closing;
  /// Yourself, bottom left: drag it anywhere. Mirrored, as you know it from a mirror; the file is not.
  void Bubble(N.Mon m) {
    pic = new WriteableBitmap(PW, PH, 96, 96, PixelFormats.Bgr32, null); var img = new Image { Source = pic, Stretch = Stretch.UniformToFill, RenderTransformOrigin = new(.5, .5), RenderTransform = new ScaleTransform(-1, 1) }; var face = new Border { CornerRadius = new(16), Background = Ui.Ink, Child = img, ClipToBounds = true }; face.SizeChanged += (_, _) => img.Clip = new RectangleGeometry(new Rect(0, 0, face.ActualWidth, face.ActualHeight), 16, 16);
    w = Ui.Win(); w.Content = new Border { BorderBrush = Ui.B("#30ffffff"), BorderThickness = new(1), CornerRadius = new(17), Child = face, Cursor = Cursors.SizeAll, ToolTip = "Your camera. Drag it out of the way: it is not in the recording" }; w.MouseLeftButtonDown += (_, _) => { try { w.DragMove(); } catch { } }; w.Show(); int cx = (int)(224 * m.Scale), cy = (int)(126 * m.Scale); Ui.Place(w, m.Work.L + (int)(18 * m.Scale), m.Work.B - cy - (int)(18 * m.Scale), cx, cy);
  }
  public void End() { closing = true; try { p.StandardInput.Write("q"); p.StandardInput.Flush(); } catch { } } public void Wait() { try { if (!p.WaitForExit(9000)) p.Kill(); } catch { } }
  public void Close() { closing = true; try { if (p is { HasExited: false }) p.Kill(); } catch { } w?.Close(); w = null; }
}
