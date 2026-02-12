import SwiftUI

struct ProfileView: View {

    var body: some View {
        ZStack {
            LinearGradient(colors: [.black, .purple.opacity(0.4)],
                           startPoint: .top,
                           endPoint: .bottom)
                .ignoresSafeArea()

            VStack(spacing: 24) {

                // HEADER
                Text("ProfitPad")
                    .font(.system(size: 28, weight: .bold))
                    .foregroundStyle(
                        LinearGradient(colors: [.pink, .orange],
                                       startPoint: .leading,
                                       endPoint: .trailing)
                    )
                    .padding(.top, 10)

                VStack(spacing: 12) {
                    Image(systemName: "person.crop.circle")
                        .resizable()
                        .frame(width: 100, height: 100)
                        .foregroundColor(.white.opacity(0.95))

                    Text("Your Profile")
                        .font(.title2.bold())
                        .foregroundColor(.white)
                }

                VStack(spacing: 18) {
                    profileCard("Account Settings", icon: "gearshape.fill")
                    profileCard("Privacy", icon: "lock.fill")
                    profileCard("Support", icon: "questionmark.circle.fill")
                    profileCard("About ProfitPad", icon: "info.circle.fill")
                }
                .padding(.horizontal)

                Spacer()
            }
        }
    }

    func profileCard(_ title: String, icon: String) -> some View {
        HStack {
            Image(systemName: icon)
                .font(.title2)
                .foregroundColor(.white)

            Text(title)
                .font(.headline)
                .foregroundColor(.white)

            Spacer()

            Image(systemName: "chevron.right")
                .foregroundColor(.gray)
        }
        .padding()
        .background(Color.white.opacity(0.1))
        .cornerRadius(16)
    }
}
