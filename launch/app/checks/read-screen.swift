// Reads the words on a screenshot and fails unless the title screen is there: swift read-screen.swift shot.png
import Foundation
import Vision
let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
try VNImageRequestHandler(url: URL(fileURLWithPath: CommandLine.arguments[1])).perform([request])
let words = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: " | ")
print("::notice title=iPhone screen::\(words.isEmpty ? "no words found" : words)")
exit(words.uppercased().contains("PLAY") && words.uppercased().contains("SETTINGS") ? 0 : 1)
