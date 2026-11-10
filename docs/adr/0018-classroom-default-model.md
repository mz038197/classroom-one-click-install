# 連線後以 `chat.defaultModel` 讓新對話使用 VCRouter

學生連上課堂後，VS Code Chat 不會自己切到 VCRouter：對話中途才出現的 BYOK 模型不會被選取，重啟後「還原上一個對話」又會換回那個對話的模型。我們決定：連線期間把使用者層級的 `chat.defaultModel` 設為 Session Model Allowlist 的第一個 VCRouter 模型 id。VS Code 會監看這個設定，空白對話（含每次開新對話）立刻套用，不必重啟；已有內容的舊對話維持原模型。寫入前記住學生原本的值，Clear Classroom Connection 時只有設定仍是我們寫的值才還原或刪除。擴充與 VansPod 用同一套規則，避免兩邊行為不一致。

## Considered Options

- **`workbench.action.chat.open` 帶 `modelSelector`（0.2.13）**：否決。只有擴充能呼叫，VansPod 在 VS Code 外面做不到；重啟後要猜時間再選一次才蓋得過還原對話。
- **直接改 `state.vscdb` 的 `chat.currentLanguageModel.panel`**：否決。要重啟才生效，重啟後仍被還原對話蓋掉，且是未公開的內部格式。
- **VansPod 透過擴充的 URI 代為切換**：否決。學生不一定裝擴充，兩邊會變成兩種機制。

## Consequences

- `chat.defaultModel` 是 VS Code 公開設定；比對的是模型 `metadata.id`，不帶 vendor／provider。指向的模型不存在時 VS Code 退回自己的預設，所以殘留不會讓 Chat 壞掉。
- 學生已在用的舊對話不會被強切；提示文字改說「新對話會自動使用 VCRouter」。
- 這給 Allowlist 順序多了一層意義：第一個模型就是課堂預設。
