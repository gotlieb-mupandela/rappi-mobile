import ExpoModulesCore
import UIKit

public class SaveToDownloadsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SaveToDownloads")

    AsyncFunction("saveAsync") { (filename: String, data: Data, mimeType: String, promise: Promise) in
      if data.isEmpty {
        promise.reject("ERR_SAVE", "The file is empty.")
        return
      }
      let safeName = URL(fileURLWithPath: filename).lastPathComponent
      _ = mimeType
      let url = FileManager.default.temporaryDirectory.appendingPathComponent(safeName.isEmpty ? "quotation.pdf" : safeName)
      do {
        try data.write(to: url, options: .atomic)
      } catch {
        promise.reject("ERR_SAVE", error.localizedDescription)
        return
      }

      DispatchQueue.main.async {
        guard let controller = self.appContext?.utilities?.currentViewController() else {
          promise.reject("ERR_SAVE", "Could not open the download.")
          return
        }
        let activity = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        if UIDevice.current.userInterfaceIdiom == .pad {
          activity.popoverPresentationController?.sourceView = controller.view
          activity.popoverPresentationController?.sourceRect = CGRect(
            x: controller.view.bounds.midX,
            y: controller.view.bounds.midY,
            width: 0,
            height: 0
          )
        }
        activity.completionWithItemsHandler = { _, completed, _, activityError in
          if let activityError {
            promise.reject("ERR_SAVE", activityError.localizedDescription)
          } else if completed {
            promise.resolve(nil)
          } else {
            promise.reject("ERR_CANCEL", "The file picker was cancelled by the user")
          }
        }
        controller.present(activity, animated: true)
      }
    }
  }
}
