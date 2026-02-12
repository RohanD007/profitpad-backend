//
//  Extensions.swift
//  ProfitPad
//
//  Created by Rohan  Dengle on 11/17/25.
//

import Foundation

extension String {
    func cleanedMarkdown() -> String {
        self
            .replacingOccurrences(of: "**", with: "")
            .replacingOccurrences(of: "###", with: "")
            .replacingOccurrences(of: "##", with: "")
            .replacingOccurrences(of: "#", with: "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
    }
}
