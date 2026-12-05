// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/targets/widget/UnreadMail.swift
// Responsibility:   Implements UnreadMail.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import SwiftUI
import WidgetKit

private let appGroup = "group.pl.danaco-core.nexus-mail"

struct UnreadEntry: TimelineEntry {
    let date: Date
    let unread: Int
    let labelUnread: String
    let labelCompose: String
}

struct UnreadProvider: TimelineProvider {
    private func current() -> UnreadEntry {
        let defaults = UserDefaults(suiteName: appGroup)
        return UnreadEntry(
            date: Date(),
            unread: defaults?.integer(forKey: "unread") ?? 0,
            labelUnread: defaults?.string(forKey: "labelUnread") ?? "Nexus Mail",
            labelCompose: defaults?.string(forKey: "labelCompose") ?? "+"
        )
    }

    func placeholder(in context: Context) -> UnreadEntry {
        UnreadEntry(date: Date(), unread: 0, labelUnread: "Nexus Mail", labelCompose: "+")
    }

    func getSnapshot(in context: Context, completion: @escaping (UnreadEntry) -> Void) {
        completion(current())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<UnreadEntry>) -> Void) {
        // The app reloads the timeline whenever the count changes; the system refreshes it hourly otherwise.
        let next = Calendar.current.date(byAdding: .hour, value: 1, to: Date()) ?? Date()
        completion(Timeline(entries: [current()], policy: .after(next)))
    }
}

struct UnreadView: View {
    let entry: UnreadEntry

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(entry.labelUnread)
                .font(.caption)
                .foregroundStyle(.secondary)
            Text("\(entry.unread)")
                .font(.system(size: 40, weight: .bold))
            Spacer()
            Link(destination: URL(string: "pl.danaco-core.nexus-mail://compose")!) {
                Text(entry.labelCompose)
                    .font(.footnote.weight(.semibold))
                    .padding(.horizontal, 12)
                    .padding(.vertical, 6)
                    .background(Color.accentColor, in: Capsule())
                    .foregroundStyle(.white)
            }
        }
        .accessibilityElement(children: .combine)
        .widgetURL(URL(string: "pl.danaco-core.nexus-mail://mail"))
        .containerBackground(.background, for: .widget)
    }
}

struct UnreadMail: Widget {
    let kind = "UnreadMail"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: UnreadProvider()) { entry in
            UnreadView(entry: entry)
        }
        .configurationDisplayName("Nexus Mail")
        .description("Liczba nieprzeczytanych wiadomości.")
        .supportedFamilies([.systemSmall])
    }
}

@main
struct UnreadMailBundle: WidgetBundle {
    var body: some Widget {
        UnreadMail()
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
