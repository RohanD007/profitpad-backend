//
//  ProfileView.swift
//  ProfitPad
//

import SwiftUI
import PhotosUI

struct ProfileView: View {

    @EnvironmentObject var ideaStore: IdeaStore

    @AppStorage("username") private var username: String = "ProfitPad User"
    @AppStorage("profileImageData") private var profileImageData: Data?

    @State private var tempName = ""
    @State private var showEdit = false
    @State private var selectedPhoto: PhotosPickerItem? = nil

    @State private var glow = false

    var profileImage: UIImage? {
        guard let data = profileImageData else { return nil }
        return UIImage(data: data)
    }

    var body: some View {

        NavigationStack {
            ZStack {
                LiveBackground()
                    .ignoresSafeArea()

                VStack(spacing: 16) {

                    // ───────────────────────────────
                    // TITLE (NO GAP)
                    // ───────────────────────────────
                    Text("ProfitPad")
                        .font(.system(size: 34, weight: .heavy))
                        .foregroundStyle(
                            LinearGradient(colors: [.pink, .orange],
                                           startPoint: .leading,
                                           endPoint: .trailing)
                        )
                        .padding(.top, 16)

                    // ───────────────────────────────
                    // PROFILE PICTURE WITH GLOW
                    // ───────────────────────────────
                    ZStack {
                        Circle()
                            .stroke(
                                LinearGradient(
                                    colors: glow ? [.pink, .orange] :
                                        [.pink.opacity(0.3), .orange.opacity(0.3)],
                                    startPoint: .topLeading,
                                    endPoint: .bottomTrailing
                                ),
                                lineWidth: glow ? 6 : 3
                            )
                            .frame(width: 118, height: 118)
                            .blur(radius: glow ? 8 : 2)

                        if let img = profileImage {
                            Image(uiImage: img)
                                .resizable()
                                .scaledToFill()
                                .frame(width: 100, height: 100)
                                .clipShape(Circle())
                        } else {
                            Image(systemName: "person.crop.circle.fill")
                                .resizable()
                                .frame(width: 100, height: 100)
                                .foregroundColor(.white.opacity(0.9))
                        }

                        // EDIT BUTTON ON AVATAR
                        PhotosPicker(selection: $selectedPhoto, matching: .images) {
                            Circle()
                                .fill(.orange)
                                .frame(width: 34, height: 34)
                                .shadow(color: .orange.opacity(0.8), radius: 4)
                                .overlay(
                                    Image(systemName: "pencil")
                                        .foregroundColor(.white)
                                        .font(.system(size: 16, weight: .bold))
                                )
                        }
                        .offset(x: 40, y: 40)
                    }
                    .onAppear { glow = true }

                    // ───────────────────────────────
                    // NAME + EDIT BUTTON
                    // ───────────────────────────────
                    HStack(spacing: 8) {
                        Text(username)
                            .font(.system(size: 22, weight: .semibold))
                            .foregroundColor(.white)

                        Button {
                            tempName = username
                            showEdit = true
                        } label: {
                            Image(systemName: "pencil.circle.fill")
                                .foregroundColor(.orange)
                                .font(.system(size: 18))
                        }
                    }

                    // SUBTITLE
                    Text("Building ideas. Creating possibilities.")
                        .foregroundColor(.white.opacity(0.85))
                        .font(.system(size: 14))

                    // ───────────────────────────────
                    // STATS CARD (MATCHES SCREENSHOT)
                    // ───────────────────────────────
                    statsCard

                    // ───────────────────────────────
                    // SETTINGS MENU
                    // ───────────────────────────────
                    VStack(spacing: 12) {
                        menuTile("Account Settings", "gearshape.fill", AnyView(AccountSettingsView()))
                        menuTile("Privacy", "lock.fill", AnyView(PrivacyView()))
                        menuTile("Support", "questionmark.circle.fill", AnyView(SupportView()))
                        menuTile("About ProfitPad", "info.circle.fill", AnyView(AboutProfitPadView()))
                    }
                    .padding(.horizontal, 4)
                    .padding(.top, 6)

                    Spacer()
                }
                .padding(.horizontal)
            }

            // PHOTO UPDATE
            .onChange(of: selectedPhoto) { _, item in
                Task {
                    if let data = try? await item?.loadTransferable(type: Data.self) {
                        profileImageData = data
                    }
                }
            }

            // EDIT NAME SHEET
            .sheet(isPresented: $showEdit) {
                editNameSheet
            }
        }
    }

    // MARK: - Stats Card
    private var statsCard: some View {

        let ideas = ideaStore.history.count
        let favs = ideaStore.history.filter { $0.isFavorite }.count

        return HStack(spacing: 20) {

            stat("flame.fill", ideas, "Ideas")
            stat("heart.fill", favs, "Favorites")

        }
        .padding(18)
        .frame(maxWidth: .infinity)
        .background(
            RoundedRectangle(cornerRadius: 26)
                .fill(Color.white.opacity(0.06))
                .overlay(
                    RoundedRectangle(cornerRadius: 26)
                        .stroke(
                            LinearGradient(
                                colors: [
                                    Color(hex: "#FFB7A1").opacity(0.9),
                                    Color(hex: "#C6A2FF").opacity(0.9),
                                    Color(hex: "#7EE8FA").opacity(0.9)
                                ],
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing),
                            lineWidth: 1.6
                        )
                )
        )
        .padding(.horizontal, 4)
    }

    private func stat(_ icon: String, _ number: Int, _ label: String) -> some View {
        VStack(spacing: 4) {
            HStack(spacing: 6) {
                Image(systemName: icon)
                    .foregroundColor(.white)
                Text("\(number)")
                    .foregroundColor(.white)
                    .font(.system(size: 22, weight: .bold))
            }
            Text(label)
                .foregroundColor(.white.opacity(0.85))
                .font(.system(size: 12))
        }
        .frame(maxWidth: .infinity)
    }

    // MARK: - Menu Tiles
    private func menuTile(_ title: String, _ icon: String, _ destination: AnyView) -> some View {
        NavigationLink(destination: destination) {
            HStack(spacing: 12) {
                Image(systemName: icon)
                    .foregroundColor(.white.opacity(0.9))
                Text(title)
                    .foregroundColor(.white.opacity(0.95))
                    .font(.system(size: 17, weight: .semibold))
                Spacer()
                Image(systemName: "chevron.right")
                    .foregroundColor(.white.opacity(0.4))
            }
            .padding()
            .background(
                RoundedRectangle(cornerRadius: 22)
                    .fill(Color.white.opacity(0.08))
                    .overlay(
                        RoundedRectangle(cornerRadius: 22)
                            .stroke(Color.white.opacity(0.15), lineWidth: 1)
                    )
            )
        }
    }

    // MARK: - Edit Name Sheet
    private var editNameSheet: some View {
        VStack(spacing: 20) {

            Capsule()
                .fill(Color.white.opacity(0.35))
                .frame(width: 40, height: 5)
                .padding(.top, 10)

            Text("Edit Name")
                .font(.title2.bold())
                .foregroundColor(.white)

            TextField("Enter your name", text: $tempName)
                .padding()
                .background(Color.white.opacity(0.15))
                .cornerRadius(14)
                .foregroundColor(.white)
                .padding(.horizontal)

            Button {
                username = tempName
                showEdit = false
            } label: {
                Text("Save")
                    .frame(maxWidth: .infinity)
                    .padding()
                    .background(
                        LinearGradient(colors: [.pink, .orange],
                                       startPoint: .leading,
                                       endPoint: .trailing)
                    )
                    .cornerRadius(16)
                    .foregroundColor(.white)
                    .font(.headline)
            }
            .padding(.horizontal)

            Spacer()
        }
        .background(Color.black.opacity(0.7))
        .presentationDetents([.fraction(0.33)])
        .presentationCornerRadius(30)
    }
}
