import Charts
import GrowKit
import SwiftUI

/// What FitGrove read from Apple Health, straight from this phone. It works offline, and decides nothing about the tree.
struct HealthScreen: View {
  /// As chosen in FitGrove, which can differ from the phone's own.
  enum Units: String, Identifiable {
    case lb, kg
    var id: Self { self }
  }

  let units: Units
  private let sync = HealthSync.shared
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(alignment: .leading, spacing: 16) {
          if let week = sync.week {
            Text(week.headline).font(.system(.title2, design: .serif)).accessibilityAddTraits(.isHeader)
            if !week.workouts.isEmpty { workouts(week) }
            if week.hasSteps { steps(week) }
            today(week)
          }
          status
          Text("FitGrove only reads the last 7 days, and what you type in wins. Something missing? In the Health app, tap your picture, Apps, then FitGrove.")
            .font(.footnote).foregroundStyle(Color.haze)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(20)
      }
      .background(Color("Night"))
      .foregroundStyle(Color.cream)
      .navigationTitle("Apple Health")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
    }
    .tint(Color.sun)
    .preferredColorScheme(.dark)
    .onAppear { sync.sync() }
  }

  private func workouts(_ week: HealthWeek) -> some View {
    Card(title: "Minutes moving") {
      Chart(week.days) { day in
        BarMark(x: .value("Day", day.start, unit: .day), y: .value("Minutes", day.minutes)).foregroundStyle(Color.leaf).cornerRadius(4)
      }
      .week()
      ForEach(week.workouts.prefix(5)) { one in
        LabeledContent {
          Text("\(one.minutes) min").foregroundStyle(Color.cream)
        } label: {
          Text(one.type).foregroundStyle(Color.cream)
          Text(one.start.formatted(.dateTime.weekday(.wide).hour().minute())).font(.footnote).foregroundStyle(Color.haze)
        }
        .accessibilityElement(children: .combine)
      }
    }
  }

  private func steps(_ week: HealthWeek) -> some View {
    Card(title: "Steps") {
      Chart(week.days) { day in
        BarMark(x: .value("Day", day.start, unit: .day), y: .value("Steps", day.steps)).foregroundStyle(Color.sun).cornerRadius(4)
      }
      .week()
    }
  }

  @ViewBuilder
  private func today(_ week: HealthWeek) -> some View {
    if week.water != nil || week.calories != nil || week.weight != nil {
      Card(title: "Also from Health") {
        if let water = week.water { row("Water today", volume(water)) }
        if let calories = week.calories { row("Calories eaten today", calories.formatted(.number.precision(.fractionLength(0)))) }
        if let weight = week.weight { row("Latest weight", mass(weight)) }
      }
    }
  }

  private func row(_ name: String, _ value: String) -> some View {
    LabeledContent { Text(value).foregroundStyle(Color.cream) } label: { Text(name).foregroundStyle(Color.cream) }
  }

  private var status: some View {
    HStack {
      Group {
        switch sync.status?.state {
        case "ok": Label("Your tree is up to date", systemImage: "leaf.fill")
        case "failed": Label(sync.status?.message ?? "The last sync didn't work", systemImage: "wifi.exclamationmark")
        default: Label("Checking Apple Health", systemImage: "arrow.triangle.2.circlepath")
        }
      }
      .font(.subheadline)
      Spacer()
      Button("Sync now") { sync.sync() }
        .buttonStyle(.bordered)
        .disabled(sync.status?.state == "syncing")
    }
  }

  private func volume(_ ml: Double) -> String {
    let amount = Measurement(value: ml, unit: UnitVolume.milliliters)
    return (units == .lb ? amount.converted(to: .fluidOunces) : amount)
      .formatted(.measurement(width: .abbreviated, usage: .asProvided, numberFormatStyle: .number.precision(.fractionLength(0))))
  }

  private func mass(_ kg: Double) -> String {
    let amount = Measurement(value: kg, unit: UnitMass.kilograms)
    return (units == .lb ? amount.converted(to: .pounds) : amount)
      .formatted(.measurement(width: .abbreviated, usage: .asProvided, numberFormatStyle: .number.precision(.fractionLength(0...1))))
  }
}

private struct Card<Content: View>: View {
  let title: String
  @ViewBuilder let content: Content

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      Text(title).font(.headline).accessibilityAddTraits(.isHeader)
      content
    }
    .padding(16)
    .background(Color.moss, in: .rect(cornerRadius: 16))
  }
}

private extension View {
  /// One short chart with a letter for each day.
  func week() -> some View {
    frame(height: 130)
      .chartXAxis { AxisMarks(values: .stride(by: .day)) { _ in AxisValueLabel(format: .dateTime.weekday(.narrow), centered: true).foregroundStyle(Color.haze) } }
      .chartYAxis { AxisMarks(values: .automatic(desiredCount: 3)) { _ in AxisGridLine().foregroundStyle(Color.haze.opacity(0.25)); AxisValueLabel().foregroundStyle(Color.haze) } }
  }
}

/// The same colors as `style.css`.
private extension Color {
  static let cream = Color(red: 245 / 255, green: 242 / 255, blue: 224 / 255)
  static let haze = Color(red: 196 / 255, green: 210 / 255, blue: 189 / 255)
  static let moss = Color(red: 24 / 255, green: 49 / 255, blue: 38 / 255)
  static let sun = Color(red: 1, green: 211 / 255, blue: 92 / 255)
  static let leaf = Color(red: 147 / 255, green: 216 / 255, blue: 109 / 255)
}
