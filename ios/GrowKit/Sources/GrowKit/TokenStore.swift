import Foundation
import Security

/// The write token, in the Keychain, where the widget can read it too. Readable while the phone is locked, so background syncs can start.
public enum TokenStore {
  private static func query(_ account: String) -> [CFString: Any] {
    [kSecClass: kSecClassGenericPassword, kSecAttrService: "grow", kSecAttrAccount: account]
  }

  public static func load() -> String? { load("write-token") }
  public static func save(_ token: String?) { save(token, "write-token") }

  static func load(_ account: String) -> String? {
    var found: CFTypeRef?
    let status = SecItemCopyMatching(query(account).merging([kSecReturnData: true]) { $1 } as CFDictionary, &found)
    guard status == errSecSuccess, let data = found as? Data else { return nil }
    return String(decoding: data, as: UTF8.self)
  }

  static func save(_ value: String?, _ account: String) {
    SecItemDelete(query(account) as CFDictionary)
    guard let value else { return }
    let item: [CFString: Any] = [kSecValueData: Data(value.utf8), kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
    SecItemAdd(query(account).merging(item) { $1 } as CFDictionary, nil)
  }
}
