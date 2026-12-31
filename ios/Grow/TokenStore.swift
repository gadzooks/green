import Foundation
import Security

/// The write token, in the Keychain. Readable while the phone is locked, so background syncs can start.
enum TokenStore {
  private static var query: [CFString: Any] {
    [kSecClass: kSecClassGenericPassword, kSecAttrService: "grow", kSecAttrAccount: "write-token"]
  }

  static func load() -> String? {
    var found: CFTypeRef?
    let status = SecItemCopyMatching(query.merging([kSecReturnData: true]) { $1 } as CFDictionary, &found)
    guard status == errSecSuccess, let data = found as? Data else { return nil }
    return String(decoding: data, as: UTF8.self)
  }

  static func save(_ token: String?) {
    SecItemDelete(query as CFDictionary)
    guard let token else { return }
    let item: [CFString: Any] = [kSecValueData: Data(token.utf8), kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
    SecItemAdd(query.merging(item) { $1 } as CFDictionary, nil)
  }
}
