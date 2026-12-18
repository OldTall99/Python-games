param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("sprite", "background")]
  [string]$Mode,

  [Parameter(Mandatory = $true)]
  [string]$InputPath,

  [Parameter(Mandatory = $true)]
  [string]$OutputPath,

  [int]$MaxDim = 440,
  [int]$Width = 1280,
  [int]$Height = 500,
  [int]$Quality = 84
)

$ErrorActionPreference = "Stop"

$outDir = Split-Path -Parent $OutputPath
if ($outDir -and -not (Test-Path $outDir)) {
  New-Item -ItemType Directory -Force -Path $outDir | Out-Null
}

$csCode = @"
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public class BattleAssetProcessor {
    public static void ProcessSprite(string inputPath, string outputPath, int maxDim) {
        using (Bitmap srcOrig = new Bitmap(inputPath))
        using (Bitmap bmp = new Bitmap(srcOrig.Width, srcOrig.Height, PixelFormat.Format32bppArgb)) {
            using (Graphics g = Graphics.FromImage(bmp)) {
                g.DrawImage(srcOrig, 0, 0, srcOrig.Width, srcOrig.Height);
            }
            int w = bmp.Width;
            int h = bmp.Height;
            BitmapData data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
            int bytes = Math.Abs(data.Stride) * h;
            byte[] buf = new byte[bytes];
            Marshal.Copy(data.Scan0, buf, 0, bytes);

            int minX = w, minY = h, maxX = 0, maxY = 0;

            for (int y = 0; y < h; y++) {
                int row = y * data.Stride;
                for (int x = 0; x < w; x++) {
                    int idx = row + x * 4;
                    int b = buf[idx];
                    int g = buf[idx + 1];
                    int r = buf[idx + 2];
                    int maxRB = Math.Max(r, b);
                    int gExcess = g - maxRB;

                    if (g > 110 && gExcess >= 58) {
                        buf[idx] = 0;
                        buf[idx + 1] = 0;
                        buf[idx + 2] = 0;
                        buf[idx + 3] = 0;
                    } else if (gExcess > 15 && g > 70) {
                        double t = (double)(gExcess - 15) / (58.0 - 15.0);
                        int alpha = (int)Math.Round(255.0 * Math.Max(0.0, Math.Min(1.0, 1.0 - t)));
                        buf[idx + 1] = (byte)Math.Min(g, maxRB);
                        buf[idx + 3] = (byte)alpha;
                        if (alpha > 20) {
                            if (x < minX) minX = x;
                            if (x > maxX) maxX = x;
                            if (y < minY) minY = y;
                            if (y > maxY) maxY = y;
                        }
                    } else {
                        if (g > maxRB + 6 && g > 90) {
                            buf[idx + 1] = (byte)Math.Min(g, maxRB + 4);
                        }
                        if (x < minX) minX = x;
                        if (x > maxX) maxX = x;
                        if (y < minY) minY = y;
                        if (y > maxY) maxY = y;
                    }
                }
            }

            byte[] alphaCopy = new byte[w * h];
            for (int y = 0; y < h; y++) {
                int row = y * data.Stride;
                for (int x = 0; x < w; x++) {
                    alphaCopy[y * w + x] = buf[row + x * 4 + 3];
                }
            }
            for (int y = 1; y < h - 1; y++) {
                int row = y * data.Stride;
                for (int x = 1; x < w - 1; x++) {
                    if (alphaCopy[y * w + x] == 0) continue;
                    bool nearTrans =
                        alphaCopy[(y - 1) * w + x] < 128 ||
                        alphaCopy[(y + 1) * w + x] < 128 ||
                        alphaCopy[y * w + (x - 1)] < 128 ||
                        alphaCopy[y * w + (x + 1)] < 128;
                    if (nearTrans) {
                        int idx = row + x * 4;
                        int maxRB = Math.Max((int)buf[idx + 2], (int)buf[idx]);
                        if (buf[idx + 1] > maxRB) {
                            buf[idx + 1] = (byte)maxRB;
                        }
                    }
                }
            }

            Marshal.Copy(buf, 0, data.Scan0, bytes);
            bmp.UnlockBits(data);

            if (minX > maxX || minY > maxY) { minX = 0; minY = 0; maxX = w - 1; maxY = h - 1; }
            int pad = 10;
            int cx = Math.Max(0, minX - pad);
            int cy = Math.Max(0, minY - pad);
            int cw = Math.Min(w - cx, (maxX - minX + 1) + pad * 2);
            int ch = Math.Min(h - cy, (maxY - minY + 1) + pad * 2);

            double scale = Math.Min(1.0, (double)maxDim / Math.Max(cw, ch));
            int outW = Math.Max(1, (int)Math.Round(cw * scale));
            int outH = Math.Max(1, (int)Math.Round(ch * scale));

            using (Bitmap outBmp = new Bitmap(outW, outH, PixelFormat.Format32bppArgb))
            using (Graphics gOut = Graphics.FromImage(outBmp)) {
                gOut.InterpolationMode = InterpolationMode.HighQualityBicubic;
                gOut.SmoothingMode = SmoothingMode.HighQuality;
                gOut.PixelOffsetMode = PixelOffsetMode.HighQuality;
                gOut.Clear(Color.Transparent);
                gOut.DrawImage(bmp, new Rectangle(0, 0, outW, outH), new Rectangle(cx, cy, cw, ch), GraphicsUnit.Pixel);
                outBmp.Save(outputPath, ImageFormat.Png);
            }
        }
    }

    public static void ProcessBackground(string inputPath, string outputPath, int targetW, int targetH, long quality) {
        using (Bitmap src = new Bitmap(inputPath))
        using (Bitmap outBmp = new Bitmap(targetW, targetH))
        using (Graphics g = Graphics.FromImage(outBmp)) {
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.SmoothingMode = SmoothingMode.HighQuality;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            double srcRatio = (double)src.Width / src.Height;
            double dstRatio = (double)targetW / targetH;
            int sx = 0, sy = 0, sw = src.Width, sh = src.Height;
            if (dstRatio > srcRatio) {
                sh = (int)Math.Round(src.Width / dstRatio);
                sy = (int)Math.Round((src.Height - sh) * 0.65);
            }
            g.DrawImage(src, new Rectangle(0, 0, targetW, targetH), new Rectangle(sx, sy, sw, sh), GraphicsUnit.Pixel);
            ImageCodecInfo jpgEncoder = null;
            foreach (var codec in ImageCodecInfo.GetImageDecoders()) {
                if (codec.FormatID == ImageFormat.Jpeg.Guid) { jpgEncoder = codec; break; }
            }
            EncoderParameters eps = new EncoderParameters(1);
            eps.Param[0] = new EncoderParameter(Encoder.Quality, quality);
            outBmp.Save(outputPath, jpgEncoder, eps);
        }
    }
}
"@

Add-Type -TypeDefinition $csCode -ReferencedAssemblies System.Drawing

if ($Mode -eq "sprite") {
  [BattleAssetProcessor]::ProcessSprite($InputPath, $OutputPath, $MaxDim)
} else {
  [BattleAssetProcessor]::ProcessBackground($InputPath, $OutputPath, $Width, $Height, $Quality)
}

$info = Get-Item $OutputPath
Write-Host ("Processed [" + $Mode + "] -> " + $info.FullName + " (" + [math]::Round($info.Length / 1KB, 1) + " KB)")
