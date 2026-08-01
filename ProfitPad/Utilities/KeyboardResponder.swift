//
//  KeyboardResponder.swift
//  ProfitPad
//
//  Created by Rohan  Dengle on 2/18/26.
//

import SwiftUI
import Combine

final class KeyboardResponder: ObservableObject {
    @Published var height: CGFloat = 0

    private var cancellables = Set<AnyCancellable>()

    init() {
        let willShow = NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)
        let willChange = NotificationCenter.default.publisher(for: UIResponder.keyboardWillChangeFrameNotification)
        let willHide = NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)

        willShow
            .merge(with: willChange)
            .compactMap { $0.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect }
            .map { $0.height }
            .receive(on: RunLoop.main)
            .sink { [weak self] h in self?.height = h }
            .store(in: &cancellables)

        willHide
            .receive(on: RunLoop.main)
            .sink { [weak self] _ in self?.height = 0 }
            .store(in: &cancellables)
    }
}
