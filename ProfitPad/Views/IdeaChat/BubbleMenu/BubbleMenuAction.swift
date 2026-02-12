import Foundation

enum BubbleMenuAction: String, CaseIterable, Identifiable {
    case copy
    case askAI
    case delete

    var id: String { rawValue }

    var label: String {
        switch self {
        case .copy: return "Copy"
        case .askAI: return "Ask ProfitPad AI"
        case .delete: return "Delete"
        }
    }

    var systemIcon: String {
        switch self {
        case .copy: return "doc.on.doc"
        case .askAI: return "sparkles"
        case .delete: return "trash"
        }
    }
}
