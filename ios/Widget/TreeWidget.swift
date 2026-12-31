import GrowKit
import SwiftUI
import WidgetKit

@main
struct TreeWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "tree", provider: TreeProvider()) { entry in
      TreeView(entry: entry).containerBackground(Color("Night"), for: .widget)
    }
    .configurationDisplayName("Your tree")
    .description("See your tree grow with each workout.")
    .supportedFamilies([.systemSmall, .systemMedium])
    .contentMarginsDisabled()
  }
}

struct TreeEntry: TimelineEntry {
  let date: Date
  var saved: SavedTree?
  /// The server couldn't be reached, so this is the last tree that arrived.
  var isOld = false
  var message: String?
}

struct TreeProvider: TimelineProvider {
  func placeholder(in _: Context) -> TreeEntry { TreeEntry(date: .now) }

  func getSnapshot(in _: Context, completion: @escaping @Sendable (TreeEntry) -> Void) {
    Task { completion(await TreeSource.latest()) }
  }

  /// iOS decides when to refresh. The app also asks for it after a sync and when it closes.
  func getTimeline(in _: Context, completion: @escaping @Sendable (Timeline<TreeEntry>) -> Void) {
    Task { completion(Timeline(entries: [await TreeSource.latest()], policy: .after(.now.addingTimeInterval(30 * 60)))) }
  }
}

struct TreeView: View {
  @Environment(\.widgetFamily) private var family
  let entry: TreeEntry

  var body: some View {
    if let saved = entry.saved, let picture = UIImage(data: saved.picture) {
      if family == .systemSmall {
        // An overlay, so the picture's own size never stretches the widget.
        Color.clear
          .overlay { tree(picture) }
          .clipped()
          .overlay { LinearGradient(colors: [.clear, Color("Night").opacity(0.9)], startPoint: .center, endPoint: .bottom) }
          .overlay(alignment: .bottomLeading) { words(saved).padding(14) }
      } else {
        HStack(spacing: 0) {
          Color.clear.aspectRatio(1, contentMode: .fit).overlay { tree(picture) }.clipped()
          VStack(alignment: .leading, spacing: 10) {
            words(saved)
            if let next = saved.tree.next {
              ProgressView(value: Double(min(saved.tree.growth, next)), total: Double(next)).tint(Color("Sun")).accessibilityHidden(true)
            }
          }
          .padding(16)
          .frame(maxWidth: .infinity, alignment: .leading)
        }
      }
    } else {
      Text(entry.message ?? "")
        .font(.system(.subheadline, design: .rounded, weight: .semibold))
        .foregroundStyle(Color("Cream"))
        .padding(14)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)
    }
  }

  private func tree(_ picture: UIImage) -> some View {
    // Full color, because a tinted Home Screen would turn the picture into a plain block.
    Image(uiImage: picture).resizable().widgetAccentedRenderingMode(.fullColor).scaledToFill().accessibilityLabel("Your tree")
  }

  private func words(_ saved: SavedTree) -> some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(saved.tree.summary).font(.system(family == .systemSmall ? .subheadline : .title3, design: .rounded, weight: .semibold))
      if let message = entry.message {
        Text(message).font(.caption2)
      } else if entry.isOld {
        Text("From \(saved.fetchedAt, format: .dateTime.weekday().hour().minute())").font(.caption2)
      }
    }
    .foregroundStyle(Color("Cream"))
    .minimumScaleFactor(0.7)
  }
}
