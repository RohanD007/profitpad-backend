import SwiftUI

struct ChatbotView: View {

    @State private var messages: [ChatMessage] = [
        ChatMessage(text: "Hello! I'm ProfitPad AI. Share your thoughts and I’ll shape them into micro-business ideas!", isUser: false)
    ]

    @State private var inputText = ""
    @State private var isSending = false

    let ai = AIChatService.shared

    var body: some View {
        ZStack {

            LinearGradient(colors: [.black, .purple.opacity(0.4)],
                           startPoint: .top,
                           endPoint: .bottom)
                .ignoresSafeArea()

            VStack(spacing: 0) {

                // HEADER
                Text("ProfitPad")
                    .font(.system(size: 30, weight: .bold))
                    .foregroundStyle(
                        LinearGradient(colors: [.pink, .orange],
                                       startPoint: .leading,
                                       endPoint: .trailing)
                    )
                    .padding(.top, 14)

                Divider().opacity(0.2)

                // CHAT LIST
                ScrollViewReader { proxy in
                    ScrollView {
                        LazyVStack(alignment: .leading, spacing: 12) {
                            ForEach(messages) { msg in
                                ChatBubble(message: msg)
                                    .id(msg.id)
                            }
                        }
                        .padding(.horizontal)
                        .padding(.bottom, 90)
                    }
                    .onChange(of: messages) { _ in
                        scrollToBottom(proxy: proxy)
                    }
                }

                // INPUT BAR
                HStack(spacing: 10) {

                    TextField("Type a message…", text: $inputText, axis: .vertical)
                        .padding(10)
                        .background(Color.white.opacity(0.09))
                        .foregroundColor(.white)
                        .clipShape(RoundedRectangle(cornerRadius: 12))

                    Button(action: sendMessage) {
                        Image(systemName: "paperplane.fill")
                            .font(.system(size: 22, weight: .bold))
                            .foregroundStyle(
                                LinearGradient(colors: [.pink, .orange],
                                               startPoint: .topLeading,
                                               endPoint: .bottomTrailing)
                            )
                            .frame(width: 48, height: 48)
                            .background(Color.white.opacity(0.1))
                            .clipShape(RoundedRectangle(cornerRadius: 12))
                    }
                    .disabled(inputText.trimmingCharacters(in: .whitespaces).isEmpty || isSending)
                }
                .padding(.horizontal)
                .padding(.bottom, 10)
            }
        }
    }

    func scrollToBottom(proxy: ScrollViewProxy) {
        DispatchQueue.main.async {
            if let last = messages.last {
                withAnimation(.easeOut(duration: 0.25)) {
                    proxy.scrollTo(last.id, anchor: .bottom)
                }
            }
        }
    }

    func sendMessage() {
        let trimmed = inputText.trimmingCharacters(in: .whitespaces)
        guard !trimmed.isEmpty else { return }

        let newMessage = ChatMessage(text: trimmed, isUser: true)
        messages.append(newMessage)
        inputText = ""
        isSending = true

        Task {
            let reply = await ai.chat(userText: trimmed)
            let bot = ChatMessage(text: reply, isUser: false)

            await MainActor.run {
                messages.append(bot)
                isSending = false
            }
        }
    }
}
