//
//  HistoryView.swift
//  ProfitPad
//

import SwiftUI

struct HistoryView: View {

    @EnvironmentObject var ideaStore: IdeaStore

    @State private var searchText = ""
    @State private var showGrid = false
    @State private var showDeleteAllConfirm = false

    @State private var selectedIdea: Idea? = nil
    @State private var showOverview = false
    @State private var showDetail = false
    @State private var selectedTab: IdeaTab? = nil

    @State private var glow = false
    @State private var deleteModeIdea: Idea? = nil

    @State private var navigateToChat = false

    enum SortMode { case newest, oldest, favorites }
    @State private var sortMode: SortMode = .newest

    private var filteredIdeas: [Idea] {
        var list = ideaStore.history

        switch sortMode {
        case .newest: list.sort { $0.date > $1.date }
        case .oldest: list.sort { $0.date < $1.date }
        case .favorites: list = list.filter { $0.isFavorite }
        }

        if !searchText.isEmpty {
            list = list.filter {
                $0.title.lowercased().contains(searchText.lowercased())
            }
        }

        return list
    }

    var body: some View {
        NavigationStack {
            ZStack {

                LiveBackground()
                    .ignoresSafeArea()

                VStack(spacing: 0) {
                    headerSection
                    sortingBar
                    searchBar.padding(.top, 12)

                    if showGrid { gridLayout }
                    else { listLayout }
                }

                // OVERVIEW POPUP
                if showOverview, let idea = selectedIdea {
                    ZStack {
                        Color.black.opacity(0.45).ignoresSafeArea()
                        LiveBackground().ignoresSafeArea()
                    }
                    .zIndex(4000)

                    overviewPopup(for: idea)
                        .transition(.opacity)
                        .zIndex(5000)
                }

                // DETAIL POPUP
                if showDetail,
                   let idea = selectedIdea,
                   let tab = selectedTab {

                    ZStack {
                        Color.black.opacity(0.45).ignoresSafeArea()
                        LiveBackground().ignoresSafeArea()
                    }
                    .zIndex(9000)

                    PopupCard(
                        tab: tab,
                        idea: idea,
                        isShowing: Binding(
                            get: { showDetail },
                            set: { v in
                                if !v {
                                    showDetail = false
                                    showOverview = true
                                }
                            }
                        )
                    )
                    .transition(AnyTransition.scale.combined(with: .opacity))
                    .zIndex(9999)
                }

                if showDeleteAllConfirm {
                    deleteAllPopup.zIndex(8000)
                }

                if deleteModeIdea != nil {
                    Color.clear
                        .contentShape(Rectangle())
                        .onTapGesture { deleteModeIdea = nil }
                }
            }
            .animation(.easeInOut(duration: 0.25), value: deleteModeIdea)
            .animation(.easeInOut(duration: 0.25), value: showOverview)
            .animation(.easeInOut(duration: 0.25), value: showDetail)

            .navigationDestination(isPresented: $navigateToChat) {
                if let idea = selectedIdea {
                    ChatWithIdea(idea: idea)
                }
            }
        }
    }
}

//////////////////////////////////////////////////////////
// MARK: - COMPONENTS
//////////////////////////////////////////////////////////

extension HistoryView {

    private var headerSection: some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text("ProfitPad")
                    .font(.system(size: 34, weight: .heavy))
                    .foregroundStyle(
                        LinearGradient(colors: [.pink, .orange],
                                       startPoint: .leading,
                                       endPoint: .trailing)
                    )

                Text("Your Saved Ideas")
                    .foregroundColor(.white)
                    .font(.system(size: 21, weight: .bold))
            }

            Spacer()

            Button {
                withAnimation { showGrid.toggle() }
            } label: {
                Image(systemName: showGrid ? "list.bullet" : "square.grid.2x2")
                    .foregroundColor(.white)
                    .padding(10)
                    .background(Color.white.opacity(0.18))
                    .clipShape(Circle())
            }

            Button {
                showDeleteAllConfirm = true
            } label: {
                Text("Delete All")
                    .foregroundColor(.white)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 10)
                    .background(Color.red.opacity(0.85))
                    .clipShape(Capsule())
            }
        }
        .padding()
    }

    private var sortingBar: some View {
        HStack(spacing: 12) {
            sortPill("Newest", .newest)
            sortPill("Oldest", .oldest)
            sortPill("Favorites", .favorites)
        }
        .padding(.horizontal)
    }

    private func sortPill(_ title: String, _ mode: SortMode) -> some View {
        Button { sortMode = mode } label: {
            Text(title)
                .font(.system(size: 14, weight: .semibold))
                .padding(.vertical, 8)
                .padding(.horizontal, 16)
                .background(
                    Capsule().fill(
                        sortMode == mode
                        ? AnyShapeStyle(
                            LinearGradient(colors: [.pink, .orange],
                                           startPoint: .leading,
                                           endPoint: .trailing)
                        )
                        : AnyShapeStyle(Color.white.opacity(0.15))
                    )
                )
                .foregroundColor(.white)
        }
    }

    private var searchBar: some View {
        HStack {
            Image(systemName: "magnifyingglass")
                .foregroundColor(.white.opacity(0.6))

            TextField("Search ideas…", text: $searchText)
                .foregroundColor(.white)
        }
        .padding()
        .background(Color.white.opacity(0.12))
        .cornerRadius(14)
        .padding(.horizontal)
    }

    //////////////////////////////////////////////////////////
    // LIST LAYOUT — SWIPE RIGHT FAVORITE + HEART ICON APPEARS
    //////////////////////////////////////////////////////////
    private var listLayout: some View {
        List {
            ForEach(filteredIdeas) { idea in
                listRow(idea)
                    .listRowBackground(Color.clear)

                    // Swipe left → delete
                    .swipeActions(edge: .trailing) {
                        Button(role: .destructive) {
                            ideaStore.delete(idea)
                        } label: {
                            Label("Delete", systemImage: "trash")
                        }
                    }

                    // Swipe right → favorite / unfavorite
                    .swipeActions(edge: .leading) {
                        Button {
                            ideaStore.toggleFavorite(idea)
                        } label: {
                            Label(
                                idea.isFavorite ? "Unfavorite" : "Favorite",
                                systemImage: "heart.fill"
                            )
                        }
                        .tint(idea.isFavorite ? .purple : .pink)
                    }
            }
        }
        .scrollContentBackground(.hidden)
        .listStyle(.plain)
    }

    //////////////////////////////////////////////////////////
    // LIST ROW — HEART APPEARS ONLY IF FAVORITED
    //////////////////////////////////////////////////////////
    private func listRow(_ idea: Idea) -> some View {
        HStack {

            VStack(alignment: .leading, spacing: 4) {
                Text(idea.title)
                    .foregroundColor(.white)
                    .font(.system(size: 17, weight: .semibold))
                    .lineLimit(2)

                Text(idea.date.formatted(date: .abbreviated, time: .shortened))
                    .foregroundColor(.white.opacity(0.6))
                    .font(.system(size: 13))
            }

            Spacer()

            // ❤️ Visible only when favorited
            if idea.isFavorite {
                Image(systemName: "heart.fill")
                    .foregroundColor(.red)
                    .font(.system(size: 20))
                    .transition(.opacity.combined(with: .scale))
            }
        }
        .padding()
        .background(Color.white.opacity(0.10))
        .clipShape(RoundedRectangle(cornerRadius: 18))
        .contentShape(Rectangle())
        .onTapGesture {
            selectedIdea = idea
            withAnimation(.spring()) { showOverview = true }
        }
    }

    //////////////////////////////////////////////////////////
    // GRID — SAME HEART BEHAVIOR (ONLY SHOW IF FAVORITED)
    //////////////////////////////////////////////////////////
    private var gridLayout: some View {
        let cols = [
            GridItem(.flexible(), spacing: 14),
            GridItem(.flexible(), spacing: 14)
        ]

        return ScrollView {
            LazyVGrid(columns: cols, spacing: 14) {
                ForEach(filteredIdeas) { idea in
                    gridCard(idea)
                }
            }
            .padding(.horizontal)
            .padding(.top, 12)
        }
    }

    private func gridCard(_ idea: Idea) -> some View {

        let isDelete = deleteModeIdea?.id == idea.id

        return ZStack {
            RoundedRectangle(cornerRadius: 18)
                .fill(isDelete ? Color.red.opacity(0.75) : Color.white.opacity(0.12))

            if isDelete {
                Button {
                    ideaStore.delete(idea)
                    deleteModeIdea = nil
                } label: {
                    Image(systemName: "trash.fill")
                        .font(.system(size: 38, weight: .bold))
                        .foregroundColor(.white)
                }

            } else {
                VStack(alignment: .leading, spacing: 6) {

                    Text(idea.title)
                        .foregroundColor(.white)
                        .font(.system(size: 18, weight: .semibold))
                        .lineLimit(3)
                        .minimumScaleFactor(0.55)
                        .frame(maxWidth: .infinity, alignment: .leading)

                    Spacer(minLength: 4)

                    if idea.isFavorite {
                        Image(systemName: "heart.fill")
                            .foregroundColor(.red)
                            .font(.system(size: 20))
                            .frame(maxWidth: .infinity, alignment: .trailing)
                    }

                    Text(idea.date.formatted(date: .abbreviated, time: .omitted))
                        .foregroundColor(.white.opacity(0.85))
                        .font(.system(size: 13))
                        .padding(.top, 6)
                }
                .padding(14)
            }
        }
        .frame(height: 150)
        .onTapGesture {
            if deleteModeIdea == nil {
                selectedIdea = idea
                withAnimation(.spring()) { showOverview = true }
            }
        }
        .onLongPressGesture {
            withAnimation(.easeInOut(duration: 0.22)) {
                deleteModeIdea = idea
            }
        }
    }

    //////////////////////////////////////////////////////////
    // OVERVIEW POPUP + CHAT BUTTON (UNCHANGED)
    //////////////////////////////////////////////////////////

    private func overviewPopup(for idea: Idea) -> some View {
        ZStack {
            VStack(spacing: 24) {

                HStack {
                    Spacer()
                    Button {
                        withAnimation(.spring()) {
                            showOverview = false
                            selectedIdea = nil
                        }
                    } label: {
                        Image(systemName: "xmark.circle.fill")
                            .font(.system(size: 34))
                            .foregroundColor(.white)
                    }
                }

                Text(idea.title)
                    .font(.system(size: 28, weight: .bold))
                    .foregroundStyle(
                        LinearGradient(colors: [.pink, .orange],
                                       startPoint: .leading,
                                       endPoint: .trailing)
                    )
                    .multilineTextAlignment(.center)
                    .padding(.horizontal)

                VStack(spacing: 18) {

                    OverviewButton(
                        title: "Idea Description",
                        subtitle: "Explore concept",
                        icon: "lightbulb.fill",
                        color: .yellow
                    ) {
                        selectedTab = .description
                        showDetail = true
                        showOverview = false
                    }

                    OverviewButton(
                        title: "Monetization Potential",
                        subtitle: "Revenue model",
                        icon: "chart.bar.fill",
                        color: .green
                    ) {
                        selectedTab = .monetization
                        showDetail = true
                        showOverview = false
                    }

                    OverviewButton(
                        title: "Quick Actions",
                        subtitle: "Start today",
                        icon: "bolt.fill",
                        color: .blue
                    ) {
                        selectedTab = .actions
                        showDetail = true
                        showOverview = false
                    }

                    // CHAT BUTTON
                    NeonChatButton(title: "Chat With This Idea") {
                        selectedIdea = idea
                        showOverview = false
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.20) {
                            navigateToChat = true
                        }
                    }
                }

                Text(idea.isPatentSafe ? "Not Patented — Safe ✔" :
                     "Patent Conflict Possible ✘")
                    .foregroundColor(idea.isPatentSafe ? .green : .red)
                    .font(.headline)
                    .padding(.top, 10)

            }
            .padding()
            .background(Color.black.opacity(0.82))
            .clipShape(RoundedRectangle(cornerRadius: 30))
            .overlay(neonOverviewGlow)
            .padding(.horizontal, 22)
            .onAppear {
                withAnimation(.easeInOut(duration: 2).repeatForever(autoreverses: true)) {
                    glow.toggle()
                }
            }
        }
    }

    private var neonOverviewGlow: some View {
        RoundedRectangle(cornerRadius: 30)
            .stroke(
                LinearGradient(
                    colors: [
                        Color.pink.opacity(glow ? 0.85 : 0.40),
                        Color.orange.opacity(glow ? 0.85 : 0.40)
                    ],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                ),
                lineWidth: glow ? 4 : 2.5
            )
            .shadow(color: .pink.opacity(glow ? 0.6 : 0.20), radius: glow ? 14 : 5)
            .shadow(color: .orange.opacity(glow ? 0.55 : 0.18), radius: glow ? 12 : 4)
    }

    private var deleteAllPopup: some View {
        ZStack {
            Color.black.opacity(0.45).ignoresSafeArea()

            VStack(spacing: 18) {

                Text("Delete All Ideas?")
                    .foregroundColor(.white)
                    .font(.system(size: 22, weight: .bold))

                Text("This cannot be undone.")
                    .foregroundColor(.white.opacity(0.7))

                HStack(spacing: 14) {

                    Button("Cancel") {
                        showDeleteAllConfirm = false
                    }
                    .foregroundColor(.white)
                    .padding()
                    .background(Color.white.opacity(0.15))
                    .cornerRadius(12)

                    Button("Delete") {
                        ideaStore.deleteAll()
                        showDeleteAllConfirm = false
                    }
                    .foregroundColor(.white)
                    .padding()
                    .background(Color.red)
                    .cornerRadius(12)
                }
            }
            .padding()
            .background(Color.black.opacity(0.8))
            .cornerRadius(20)
            .padding(.horizontal, 24)
        }
    }
}

//////////////////////////////////////////////////////////
// MARK: - Sexy Neon Purple Chat Button (unchanged)
//////////////////////////////////////////////////////////

struct NeonChatButton: View {

    let title: String
    let action: () -> Void
    @State private var glow = false

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 18, weight: .bold))
                .foregroundColor(.white)
                .padding(.vertical, 18)
                .frame(maxWidth: .infinity)
                .background(Color.black.opacity(0.55))
                .overlay(
                    RoundedRectangle(cornerRadius: 40)
                        .stroke(
                            LinearGradient(
                                colors: [
                                    Color.purple.opacity(glow ? 1 : 0.5),
                                    Color.blue.opacity(glow ? 1 : 0.5)
                                ],
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing
                            ),
                            lineWidth: glow ? 5 : 3
                        )
                        .shadow(color: Color.purple.opacity(glow ? 0.6 : 0.25),
                                radius: glow ? 14 : 5)
                        .shadow(color: Color.blue.opacity(glow ? 0.6 : 0.25),
                                radius: glow ? 14 : 5)
                )
                .cornerRadius(40)
                .padding(.horizontal, 20)
        }
        .onAppear {
            withAnimation(.easeInOut(duration: 2).repeatForever(autoreverses: true)) {
                glow.toggle()
            }
        }
    }
}
