import SwiftUI

struct BubbleMenuView: View {
    let actions: [BubbleMenuAction]
    let onSelect: (BubbleMenuAction) -> Void

    var body: some View {
        HStack(spacing: 0) {

            ForEach(actions) { action in
                Button {
                    onSelect(action)
                } label: {
                    VStack(spacing: 6) {
                        Image(systemName: action.systemIcon)
                            .font(.system(size: 16))
                            .foregroundColor(.white)

                        Text(action.label)
                            .font(.system(size: 12))
                            .foregroundColor(.white.opacity(0.9))
                    }
                    .frame(width: 95, height: 60)
                }
                .buttonStyle(.plain)

                if action.id != actions.last?.id {
                    Divider()
                        .frame(width: 1, height: 40)
                        .background(Color.white.opacity(0.20))
                }
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 8)
        .background(Color.black.opacity(0.92))
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .shadow(color: .black.opacity(0.3), radius: 8, y: 4)
        .transition(.scale.combined(with: .opacity))
    }
}
