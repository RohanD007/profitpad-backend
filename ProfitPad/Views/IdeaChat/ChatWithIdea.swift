//
//  ChatWithIdea.swift
//  ProfitPad
//

import SwiftUI
import CoreData

struct ChatWithIdea: View {

    let idea: Idea

    @Environment(\.managedObjectContext) private var context
    @StateObject private var chatStore: ChatHistoryStore

    @State private var messages: [ChatMessage] = []
    @State private var inputText = ""
    @State private var isSending = false
    @State private var showTypingIndicator = false
    @FocusState private var focusInput: Bool

    // NEW: ChatGPT-style Ask AI pill context
    @State private var askAIContext: ChatMessage? = nil

    private let ai = IdeaDeepChatService.shared

    init(idea: Idea) {
        self.idea = idea
        _chatStore = StateObject(wrappedValue: ChatHistoryStore(context: Persistence.shared.container.viewContext))
    }

    var body: some View {
        ZStack(alignment: .bottom) {

            LiveBackground().ignoresSafeArea()

            VStack(spacing: 0) {

                headerAlignedWithBackButton
                Divider().opacity(0.18)

                messageList

                // INPUT BAR + ASK-AI PILL
                VStack(spacing: 6) {

                    if let contextMsg = askAIContext {
                        askAIPill(contextMsg)      // NEW
                            .transition(.move(edge: .bottom).combined(with: .opacity))
                    }

                    inputBar
                }
                .padding(.horizontal, 8)
                .padding(.bottom, 4)
            }
        }
        .onAppear { loadChat() }
    }

    // MARK: ChatGPT-style Ask-AI pill
    @ViewBuilder
    private func askAIPill(_ msg: ChatMessage) -> some View {
        HStack(alignment: .top, spacing: 8) {

            // arrow icon left
            Image(systemName: "arrow.uturn.left")
                .foregroundColor(.blue.opacity(0.9))
                .font(.system(size: 14, weight: .semibold))

            VStack(alignment: .leading, spacing: 4) {
                Text("Ask ProfitPad AI about:")
                    .foregroundColor(.blue.opacity(0.8))
                    .font(.system(size: 13, weight: .medium))

                Text("“\(msg.text)”")
                    .foregroundColor(.white.opacity(0.9))
                    .font(.system(size: 13))
                    .lineLimit(2)
            }

            Spacer()

            // Close button
            Button {
                withAnimation(.spring(response: 0.35, dampingFraction: 0.8)) {
                    askAIContext = nil
                }
            } label: {
                Image(systemName: "xmark.circle.fill")
                    .foregroundColor(.white.opacity(0.8))
                    .font(.system(size: 18))
            }
        }
        .padding(.vertical, 8)
        .padding(.horizontal, 12)
        .background(.black.opacity(0.55))
        .clipShape(RoundedRectangle(cornerRadius: 14))
    }

    // MARK: Load saved chat
    private func loadChat() {
        messages = chatStore.loadMessages(for: idea.id)
        if messages.isEmpty { initialMessage() }
    }

    // MARK: Header
    private var headerAlignedWithBackButton: some View {
        VStack(spacing: 0) {
            Spacer().frame(height: 0)

            Text("ProfitPad")
                .font(.system(size: 28, weight: .bold))
                .foregroundStyle(
                    LinearGradient(colors: [.pink, .orange],
                                   startPoint: .leading,
                                   endPoint: .trailing)
                )
                .padding(.top, -6)

            Text("Chat About: \(idea.title)")
                .font(.system(size: 14))
                .foregroundColor(.white.opacity(0.75))
                .padding(.top, -2)
        }
        .frame(maxWidth: .infinity)
    }

    // MARK: Message list
    private var messageList: some View {
        ScrollViewReader { proxy in
            ScrollView(showsIndicators: false) {

                LazyVStack(spacing: 3) {
                    Spacer(minLength: 0)

                    ForEach(messages) { msg in
                        ChatBubble(message: msg) { action, message in
                            handleBubbleAction(action, message)
                        }
                        .id(msg.id)
                    }

                    if showTypingIndicator {
                        typingIndicator
                            .padding(.horizontal, 12)
                            .id("typing-indicator")
                    }
                }
                .padding(.top, 6)
            }
            .onChange(of: messages) { scrollToBottom(proxy) }
            .onChange(of: showTypingIndicator) { scrollToBottom(proxy) }
            .onChange(of: focusInput) { scrollToBottom(proxy) }
        }
    }

    private func scrollToBottom(_ proxy: ScrollViewProxy) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) {
            withAnimation(.easeOut(duration: 0.22)) {
                if let last = messages.last {
                    proxy.scrollTo(last.id, anchor: .bottom)
                }
            }
        }
    }

    // MARK: Input bar
    private var inputBar: some View {
        HStack(spacing: 10) {

            TextField("Message…", text: $inputText)
                .padding(.vertical, 8)
                .padding(.horizontal, 12)
                .foregroundColor(.white)
                .background(Color.white.opacity(0.10))
                .clipShape(RoundedRectangle(cornerRadius: 14))
                .focused($focusInput)

            Button(action: sendMessage) {
                Image(systemName: "paperplane.fill")
                    .font(.system(size: 18, weight: .bold))
                    .foregroundColor(.white)
                    .padding(10)
                    .background(Color.white.opacity(0.14))
                    .clipShape(RoundedRectangle(cornerRadius: 14))
            }
            .disabled(isSending || inputText.trimmingCharacters(in: .whitespaces).isEmpty)
        }
    }

    // MARK: Send message
    private func sendMessage() {

        let userMsg: ChatMessage

        if let ctx = askAIContext {
            // ChatGPT behavior: reply ABOUT a specific message
            userMsg = ChatMessage(text: "About: \"\(ctx.text)\" → \(inputText)", isUser: true)
            askAIContext = nil
        } else {
            userMsg = ChatMessage(text: inputText, isUser: true)
        }

        inputText = ""
        messages.append(userMsg)
        chatStore.saveMessage(userMsg, for: idea.id)

        isSending = true
        showTypingIndicator = true
        focusInput = false

        let history = messages

        Task {
            let replyText = await ai.respond(to: history, about: idea)

            await MainActor.run {
                let aiMsg = ChatMessage(text: replyText, isUser: false)
                messages.append(aiMsg)
                chatStore.saveMessage(aiMsg, for: idea.id)

                showTypingIndicator = false
                isSending = false
            }
        }
    }

    // MARK: Handle bubble actions
    private func handleBubbleAction(_ action: BubbleMenuAction, _ msg: ChatMessage) {

        switch action {

        case .copy:
            UIPasteboard.general.string = msg.text

        case .delete:
            chatStore.deleteMessage(msg.id)
            messages.removeAll { $0.id == msg.id }

        case .askAI:
            withAnimation(.spring(response: 0.35, dampingFraction: 0.8)) {
                askAIContext = msg
            }
            focusInput = true
        }
    }

    // MARK: Typing indicator
    private var typingIndicator: some View {
        HStack {
            Text("AI is typing…")
                .font(.system(size: 14))
                .foregroundColor(.white.opacity(0.65))
            Spacer()
        }
    }

    // MARK: Initial message
    private func initialMessage() {
        let first = ChatMessage(
            text: "Let's explore your idea: \(idea.title). Ask me anything related to improving or expanding this idea.",
            isUser: false
        )

        messages.append(first)
        chatStore.saveMessage(first, for: idea.id)
    }
}
