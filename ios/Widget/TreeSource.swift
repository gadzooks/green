import CryptoKit
import Foundation
import GrowKit

/// The last tree that arrived, with its picture, so the widget has something to show offline.
struct SavedTree: Codable {
  let tree: TreeState
  let picture: Data
  let fetchedAt: Date
  /// A hash of the token, so nobody sees the tree of whoever used the app before them.
  let person: String

  private static let file = URL.cachesDirectory.appending(path: "tree.json")

  static func load(for person: String) -> SavedTree? {
    guard let data = try? Data(contentsOf: file), let saved = try? JSONDecoder().decode(SavedTree.self, from: data) else { return nil }
    return saved.person == person ? saved : nil
  }

  func save() { try? JSONEncoder().encode(self).write(to: Self.file, options: .atomic) }
  static func delete() { try? FileManager.default.removeItem(at: file) }
}

enum TreeSource {
  private enum Problem: Error { case rejected, server }

  static func latest() async -> TreeEntry {
    guard let token = TokenStore.load() else {
      SavedTree.delete()
      return TreeEntry(date: .now, message: "Open FitGrove to see your tree")
    }
    let person = SHA256.hash(data: Data(token.utf8)).map { String(format: "%02x", $0) }.joined()
    do {
      let saved = try await fetch(token, person)
      saved.save()
      return TreeEntry(date: .now, saved: saved)
    } catch {
      let rejected = if case Problem.rejected = error { true } else { false }
      let message = rejected ? "Open FitGrove to reconnect" : nil
      if let saved = SavedTree.load(for: person) { return TreeEntry(date: .now, saved: saved, isOld: true, message: message) }
      return TreeEntry(date: .now, message: message ?? "Can't reach FitGrove yet")
    }
  }

  /// Both the state and its picture, or neither.
  private static func fetch(_ token: String, _ person: String) async throws -> SavedTree {
    var request = URLRequest(url: Server.url.appending(path: "v1/tree"), timeoutInterval: 10)
    request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    let tree = try JSONDecoder().decode(TreeState.self, from: try await data(for: request))
    let picture = try await data(for: URLRequest(url: Server.url.appending(path: tree.picturePath), timeoutInterval: 10))
    return SavedTree(tree: tree, picture: picture, fetchedAt: .now, person: person)
  }

  private static func data(for request: URLRequest) async throws -> Data {
    let (data, response) = try await URLSession.shared.data(for: request)
    switch (response as? HTTPURLResponse)?.statusCode {
    case 200: return data
    case 401: throw Problem.rejected
    default: throw Problem.server
    }
  }
}
