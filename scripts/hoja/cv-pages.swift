// Render each page of the CV PDF to a PNG (macOS, PDFKit).
//   swift scripts/hoja/cv-pages.swift <in.pdf> <out-dir> <pixels-wide>
import AppKit
import PDFKit

let args = CommandLine.arguments
guard args.count == 4, let doc = PDFDocument(url: URL(fileURLWithPath: args[1])), let width = Double(args[3]) else {
  FileHandle.standardError.write("usage: cv-pages.swift <in.pdf> <out-dir> <pixels-wide>\n".data(using: .utf8)!)
  exit(2)
}
for index in 0..<doc.pageCount {
  guard let page = doc.page(at: index) else { continue }
  let box = page.bounds(for: .mediaBox)
  let scale = width / Double(box.width)
  let w = Int((Double(box.width) * scale).rounded()), h = Int((Double(box.height) * scale).rounded())
  let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: w, pixelsHigh: h, bitsPerSample: 8, samplesPerPixel: 4,
                             hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  let ctx = NSGraphicsContext(bitmapImageRep: rep)!
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = ctx
  let cg = ctx.cgContext
  cg.setFillColor(NSColor.white.cgColor)
  cg.fill(CGRect(x: 0, y: 0, width: w, height: h))
  cg.interpolationQuality = .high
  cg.setShouldSmoothFonts(false)
  cg.scaleBy(x: CGFloat(scale), y: CGFloat(scale))
  cg.translateBy(x: -box.origin.x, y: -box.origin.y)
  page.draw(with: .mediaBox, to: cg)
  NSGraphicsContext.restoreGraphicsState()
  let data = rep.representation(using: .png, properties: [:])!
  let out = URL(fileURLWithPath: args[2]).appendingPathComponent("page-\(index + 1).png")
  try! data.write(to: out)
  print(out.path, w, h)
}
