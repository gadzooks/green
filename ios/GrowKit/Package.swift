// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "GrowKit",
  platforms: [.iOS(.v18), .macOS(.v15)],
  products: [.library(name: "GrowKit", targets: ["GrowKit"])],
  targets: [
    .target(name: "GrowKit"),
    .testTarget(name: "GrowKitTests", dependencies: ["GrowKit"]),
  ]
)
