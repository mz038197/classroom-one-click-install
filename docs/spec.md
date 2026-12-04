# Classroom One-Click Install — 產品規格

狀態：可開工（Wayfinder 目的地交付物）  
形態：VS Code／Cursor **擴充功能**  
平台 MVP：Windows ＋ macOS  

決策來源地圖：[`.scratch/classroom-one-click-install/map.md`](../.scratch/classroom-one-click-install/map.md)

---

## 1. 產品摘要

上課時老師常投影 `uv add …`、`uvx …` 等指令，學生必須複製貼上到編輯器終端機。本產品讓學生在側邊欄：

1. **Environment Lane**：檢查／安裝固定環境工具（uv、git、Node.js、PowerShell 7）  
2. **Course Lane**：一鍵執行本課 Install Action（清單優先來自所連 Router 的 Session Catalog；失敗時 fallback 工作區 `classroom-installs.yaml`）  
3. **Snippet Lane**：複製本課 Lesson Snippet（起步程式）到剪貼簿，學生自行貼進專案檔  

指令在**整合終端機**執行；側邊欄同步進行中／成功／失敗。本課片段只複製、不執行。  
目標使用者：課堂學生（操作）、老師（維護 catalog；VS Code 學生走市集，必要時發 VSIX 備援）。

---

## 2. 範圍／非範圍

### 範圍（MVP）

- VS Code／Cursor 擴充功能側邊欄（**Router Lane「課堂連線」在上**，其下 Environment、Course，有片段時再加 Snippet Lane）  
- Router Lane（凡思 VS Code）：一顆「連線」→ 打開 Router 的 Authorization Page（OAuth Client `vans-classroom-extension`、PKCE、`openid classroom`）→ 學生在那裡輸入 Invite Code，再選 Nickname Redeem 或 Google → 回到 VS Code 換到 Classroom API Key 與 Student ID Token → BYOK Setup。等待時有「取消」與「貼上瀏覽器網址」，10 分鐘逾時。見 [ADR 0019](./adr/0019-router-lane-uses-the-authorization-page.md)。Pegasi 不從上游收這次變更。Cursor 不自動 BYOK。BYOK 寫入帶 Classroom API Key 的 `GET /extension/chat-language-models`（Session Model Allowlist；未設定＝Template 全集）。見 [ADR 0014](./adr/0014-session-model-allowlist.md)、[ADR 0013](./adr/0013-vans-nickname-redeem.md)、[ADR 0003](./adr/0003-router-sign-in-handoff.md)。  
- 環境工具：uv、git、Node.js、PowerShell 7（偵測、勾選後一次安裝、重新檢查）  
- 本課動作：載入 Session／本機 Course Catalog，執行其中的整段 `command`  
- 本課片段：同一份 Catalog 的 `snippets`，側欄複製完整 `body`（不執行、不寫檔）  
- 執行前確認完整命令；公開 `git+https` repo 假設  
- 發佈：VS Code 以 **Visual Studio Marketplace** 為主（`vans-coding.vans-classroom-install`）；**VSIX 側載**為備援（Cursor／離線／急救）。不上架 Open VSX。見 [ADR 0002](./adr/0002-vs-marketplace-publish.md)。

### 非範圍（MVP）

- 實作細節以外的「在本規格文件內完成編碼」（規格是開工依據，不是程式本身）  
- 學生任意搜尋 PyPI／npm  
- Course Lane 的 npm／pnpm／yarn  
- `uv tool install` 列為必備  
- Linux 保證  
- 私有 git 認證、SSH 改寫、`gh auth` 產品內引導  
- 學生在擴充功能內輸入自訂 **shell 命令**（邀請碼輸入除外）  
- 多份並行 Course Catalog；File Asset／新 Action Kind 一鍵下載進專案  
- 本課片段插入游標／依路徑寫檔；依進度解鎖或老師即時推送  
- `pegasi_router` 的 `snippets` 存檔 round-trip（本期只改 `vans_coding_router`；Pegasi 老師寫入的片段存檔仍會被默刪）  
- redeem rate limit 等 router 加固（另案）  
- 以 Portal 網頁兌換／下載 install 腳本為課堂主路徑（改為備援）
- Portal Session 設定頁、router 拒絕清單外模型、`install-vscode-models.cmd` 改寫（屬 Router 專案；本擴充只消費帶 key 的模型 GET）  

### 尚未定案（實作時可先採合理預設，或另開決策）

- 校園網／proxy／離線降級  
- 多根工作區要以哪個資料夾為準  
- 市集分類／關鍵字微調（身分、繁中文案、圖示已定：id `vans-coding.vans-classroom-install`）
- 介面僅繁中或可英  
- 多筆動作的部分成功／重試產品文案細節（單筆重試按鈕已在 UI 草圖中）  

---

## 3. 概念與用語

權威詞彙見根目錄 [`CONTEXT.md`](../CONTEXT.md)。摘要：

| 用語 | 意義 |
|---|---|
| Install Action | 老師策展、學生可點的一筆安裝動作（顯示名＋kind＋命令） |
| Lesson Snippet | 老師策展、學生可複製的起步程式（`id`／`title`／`body`，選填 `paste_hint`） |
| Action Kind | `skill`／`package`／`mcp`（純顯示 tag）；不是 snippet |
| Environment Tool | uv／git／Node.js／PowerShell 7（`pwsh`） |
| Course Catalog | Session YAML（Router）／fallback `classroom-installs.yaml`（`actions`＋選填 `snippets`） |
| Router Lane／Environment Lane／Course Lane／Snippet Lane | 側邊欄各區（Snippet Lane 無片段時不出現） |
| Invite Code／Classroom Nickname／Nickname Redeem／Classroom API Key／Student ID Token／BYOK Setup／Session Model Allowlist／Router Model Template | 見 [`CONTEXT.md`](../CONTEXT.md) |
| Toolchain Ready | 四工具皆偵測就緒的**總覽**狀態；只服務 Environment Lane 徽章，不是 Course Lane 總開關，也不用來啟用／禁用單一 Install Action |

---

## 4. Course Catalog

權威來源為學生所連 **Router**（`vans_coding_router`／`pegasi_router`）上、Classroom API Key 所屬 Class Session 的 YAML（`GET /extension/course-catalog`，Bearer key）。老師於 Portal 以 YAML 文字區編輯（校验失敗拒存）。擴充在兌換成功、啟動且已有 key、以及「再試遠端」時拉取；成功結果只留記憶體。手上沒有可用遠端 YAML 時 fallback 工作區根目錄檔；使用 fallback 時提示並可再試。遠端合法空清單不算失敗。見 [ADR 0006](./adr/0006-session-course-catalog.md)。

### 檔案（fallback）

- 路徑：工作區**根目錄** `classroom-installs.yaml`  
- 格式：YAML（與 Session Catalog 同形）  
- 不支援自訂路徑、多份並行清單  

### Schema

頂層鍵 `actions`（陣列，必填）與 `snippets`（陣列，可缺或 `[]`）。`snippets` 形狀非法或 id 重複 → 整份 catalog 載入失敗。見 [ADR 0012](./adr/0012-lesson-snippet-copy-lane.md)。

每筆 Install Action：

| 欄位 | 必填 | 說明 |
|---|---|---|
| `id` | 是 | 穩定識別（狀態記憶用） |
| `title` | 是 | 側邊欄顯示名稱 |
| `kind` | 是 | Action Kind：僅允許 `skill`／`package`／`mcp`（學生分別看到「Skill」「套件」「MCP」） |
| `command` | 是 | 整段要執行的 shell 命令 |
| `description` | 否 | 一行說明 |

- 執行目錄：一律工作區根目錄  
- 表達方式：以整段 `command` 為準（非結構化拆欄位組命令）  
- `kind` **純顯示**：不分區、不收合、不改變啟用／執行／依賴行為；缺漏或非法值 → 整份 catalog 載入失敗  

每筆 Lesson Snippet：

| 欄位 | 必填 | 說明 |
|---|---|---|
| `id` | 是 | 穩定識別（複製對應用）；同一 `snippets` 內不可重複 |
| `title` | 是 | 側邊欄顯示名稱 |
| `body` | 是 | 複製到剪貼簿的全文；原樣保留，不 trim |
| `paste_hint` | 否 | 顯示「貼進 …」，不寫檔 |

- 缺 `snippets` 或 `snippets: []` 都不是錯誤（Snippet Lane 不出現）  
- `body` 不是 `command`，擴充不執行  

### 範例

```yaml
actions:
  - id: peas-agent-tools
    title: 安裝 peas-agent-tools
    kind: package
    description: 從 GitHub 加入專案依賴（可升級）
    command: >-
      uv add --upgrade "peas-agent-tools @ git+https://github.com/mz038197/peas-agent-tools.git"

  - id: peas-agent-runtime
    title: 安裝 peas-agent-runtime
    kind: package
    command: >-
      uv add git+https://github.com/mz038197/peas-agent-runtime.git

  - id: dataset-streamlit-shell
    title: 安裝 dataset-streamlit-shell
    kind: package
    description: 以 uvx 從 Git 套件執行安裝入口
    command: >-
      uvx --from git+https://github.com/mz038197/dataset-streamlit-shell-installer.git add-dataset-streamlit-shell --update

  - id: add-vans-mcp
    title: 安裝課堂 MCP
    kind: mcp
    description: 把 vans-mcp 寫進工作區 .vscode/mcp.json（第一次用時再貼 Classroom API Key）
    command: >-
      uvx --from git+https://github.com/mz038197/peas-agent-mcp.git@v0.2.0#subdirectory=vans-mcp add-vans-mcp

  - id: mattpocock-skills
    title: 安裝 Matt Pocock skills
    kind: skill
    description: 以 npx 加入 mattpocock/skills
    command: >-
      npx skills@latest add mattpocock/skills

snippets:
  - id: mcp-client-stub
    title: MCP 客戶端骨架
    paste_hint: mcp_client.py
    body: |
      def call_tool(name, args):
          ...
```

決策票：[03](../.scratch/classroom-one-click-install/issues/03-grilling-catalog-schema.md)

---

## 5. Environment Lane

### 偵測

- 優先在 **VS Code** 整合終端機執行版本命令；**stdout 有可解析的版本行**才算就緒（`uv 0.x`、`git version …`、Node `v…` 且 npm 亦有版本行、`pwsh` 的 `PowerShell 7.x`）。結束碼不是 0（含 Shell Integration 未回報）仍可就緒。橫幅、命令回音、空輸出、Windows PowerShell 5.1 不算 PowerShell 7。見 [ADR 0011](./adr/0011-environment-probe-version-and-already-installed.md)、[ADR 0015](./adr/0015-powershell7-environment-tool.md)。  
- macOS 上 uv／git／Node／pwsh 的探測須含使用者 bin（見 [ADR 0008](./adr/0008-macos-probe-nvm-user-path.md)）；**nvm 只接在 Node**，不假設終端已讀 `.zshrc`。  
- 無 Shell Integration 時靜默改以系統／登入殼 PATH 跑**同一組**命令（見 [ADR 0005](./adr/0005-environment-probe-path.md)）；探測等待 Shell Integration 的時間與安裝相同（4s）；不彈警告 toast。  
- **與是否由本擴充功能安裝無關**；學生在外部終端機裝好，重開／新開整合終端後按「重新檢查」即可顯示版本。  
- Node 須同時驗證 `node` 與 `npm` 的版本行。  
- 細節與各 OS 指令：[研究 01](../.scratch/classroom-one-click-install/research/01-toolchain-install-win-mac.md)

### 側邊欄狀態

- 就緒：顯示版本號；預設不勾，可手動勾後走區級安裝當修復  
- 未就緒／失敗：顯示「未安裝」或失敗＋IT 提示，預勾  
- 「請重開終端」：不預勾  
- 列上只有勾選；區級「安裝」與「重新檢查」。空選取時安裝鈕禁用、不提示。  

### 安裝流程（僅環境工具）

1. 勾選要裝的 Environment Tool 後按區級「安裝」  
2. **一次**確認（標題「安裝所選環境工具」；列出此次將執行的命令或將開啟的網址；uv 若有 preview 則附上）  
3. 依 uv → git → Node.js → PowerShell 7 串行執行有勾的項；失敗即停；只有當前列顯示安裝中；進行中鎖定勾選與安裝鈕  
4. 成功項改為「請重開終端機」——**不要**直接標成功；未跑到的維持原狀  
5. 學生重開終端 → 重新檢查 → 成功才就緒  
6. 權限／MDM 失敗：該項保留錯誤，提示找 IT；不提權；後面的項不開始  
7. 官方安裝器**明確**表示已安裝／不必再裝（本輪：macOS git `xcode-select --install` 的 already installed）→ 視同本次流程成功 →「請重開終端機」；**不要**把泛用結束碼 1 當成已安裝。見 [ADR 0011](./adr/0011-environment-probe-version-and-already-installed.md)。  
8. 命令面板不提供與列按鈕同等的單工具安裝主入口。見 [ADR 0016](./adr/0016-environment-lane-batch-install.md)。  

| 工具 | Windows 預設 | macOS 預設 |
|---|---|---|
| uv | Astral standalone PowerShell installer | Astral standalone shell installer |
| Git | 有 winget 則 `Git.Git`（安靜旗標）；否則官網 installer | Xcode Command Line Tools |
| Node.js | 有 winget 則 `OpenJS.NodeJS.LTS`（安靜旗標）；否則官網 `.msi` | nvm 官方安裝腳本（不釘版本）＋當時 LTS（`nvm install --lts`） |
| PowerShell 7 | 有 winget 則 `Microsoft.PowerShell`（安靜旗標）；否則 Learn Windows 安裝頁 | 開啟 Learn〈Install PowerShell on macOS〉（不 brew、不 sudo tar） |

### 與 Course Lane

- 「重開終端」**只**用於環境工具；本課 `uv add`／`uvx` 不要求重開。  
- 兩條 Lane **可並行**：Environment Tool 未就緒時，本課清單與單一動作仍可點、確認後仍執行；確認框與卡片不提缺工具，失敗不解析成「請去裝環境工具」。  
- Toolchain Ready 可當徽章，不是總開關，也不用來啟用／禁用單一動作。  

決策：[ADR 0010](./adr/0010-course-lane-ungated-by-environment-tools.md)；舊票 [04](../.scratch/classroom-one-click-install/issues/04-grilling-environment-lane-behavior.md) 的「依依賴禁用」已撤回。

---

## 6. Course Lane

### 行為

- 列出 catalog 的 `title`／`description`，並顯示 `kind` 對應的 tag（Skill／套件／MCP）  
- 點擊 → **每次**確認框顯示完整 `command` → 確認後在工作區根目錄送進整合終端機  
- 狀態：未執行／進行中／成功／失敗（不因缺環境工具而多一種「已禁用」）  
- 成功後可「再執行」；失敗可「重試」  

### git+https

- MVP 假設**公開** HTTPS repo；不需 GitHub 登入／SSH／`gh auth`  
- 失敗：側邊欄短提示（查 git、網路、repo 是否仍公開）＋終端機完整輸出  

決策票：[06](../.scratch/classroom-one-click-install/issues/06-grilling-git-https-auth.md)

---

## 7. 信任邊界

可執行來源僅：

1. Environment Lane 固定偵測／官方預設安裝流程  
2. 工作區／Session Catalog 內 Install Action 的 `command`  

其餘：

- **不做** command 前綴白名單、**不做** git host 允許清單（信任教材工作區＋確認框）  
- **不提供**學生自訂命令輸入  
- 打開不可信工作區時，點本課動作等同同意執行該 YAML  
- Lesson Snippet 的 `body` 只進剪貼簿，不執行；複製不跳確認框（與 command 不同）  

決策票：[05](../.scratch/classroom-one-click-install/issues/05-grilling-trust-boundary.md)

---

## 8. UI／側邊欄 IA

採用原型**變體 A**：環境工具在上、本課安裝在下；有 Lesson Snippet 時第四區「本課片段」在本課安裝之下（無片段則整區不出現）。

必須涵蓋狀態：

- 環境：勾選、版本／未安裝／請重開終端／失敗、區級安裝與重新檢查  
- 本課：Action Kind tag、成功、進行中、失敗短提示、確認框（卡片不因缺工具改樣式或加警告）  
- 本課片段：編號、title、選填 paste_hint、約四行預覽、可展開全文（手風琴）、複製完整 body  

### 收合

- **環境工具**、**本課安裝**、**本課片段**各自可收合／展開  
- 預設：各區都展開  
- 收合狀態只記在本次 webview session；腳本／webview 完整重載後回到展開  
- 不做依 Action Kind 的子區收合（Course Lane 維持扁平清單）  

草圖：[prototypes/07-sidebar-ia.md](../.scratch/classroom-one-click-install/prototypes/07-sidebar-ia.md)  
決策票：[07](../.scratch/classroom-one-click-install/issues/07-prototype-sidebar-ia.md)

側邊欄實作：狀態真相在 extension host；產品 UI 為 **單一 Webview View**（取代 Tree View），確認框仍用編輯器原生對話框（見 [ADR 0001](./adr/0001-webview-sidebar.md)、API 研究）。

---

## 9. 技術約束

| 主題 | 約束 |
|---|---|
| 編輯器 | VS Code 擴充功能 API；Cursor 相容列入實測矩陣（文件無保證） |
| 執行與結果 | 主路徑：Shell Integration（`executeCommand`＋`onDidEndTerminalShellExecution` 取 exit code）更新側邊欄。`sendText` 僅能標「已送出／未驗證」。跨 shell 要可靠可判定結果時可用 VS Code Task |
| OS | MVP：Windows ＋ macOS |
| 發佈 | VS Code：Visual Studio Marketplace 為主；Sideload 備援；不上 Open VSX（[ADR 0002](./adr/0002-vs-marketplace-publish.md)） |
| 詳情 | [研究 02](../.scratch/classroom-one-click-install/research/02-vscode-terminal-sidebar-apis.md)、[研究 01](../.scratch/classroom-one-click-install/research/01-toolchain-install-win-mac.md) |

---

## 10. 驗收標準

實作完成 MVP 時，下列皆應可手動或自動化驗證：

1. **Catalog 載入**：課堂連線後 Course Lane 顯示 Session Catalog 的 `title`、kind tag（與選填 `description`）；無可用遠端 YAML 時 fallback 工作區 `classroom-installs.yaml` 並提示可再試遠端。  
2. **確認後執行**：點一本課動作會先顯示完整 `command`；取消不執行；確認後在工作區根目錄於整合終端機執行該命令。  
3. **外部安裝可偵測**：在編輯器外安裝 uv（或 git／Node／PowerShell 7）後，新開整合終端並按「重新檢查」，該工具顯示版本且非「未安裝」。整合終端已印出可解析版本行時，即使探測結束碼非 0，仍顯示就緒。  
4. **環境安裝不假成功**：對未安裝工具走「安裝」流程後，狀態為「請重開終端機」類提示，而非直接就緒；重開並重新檢查後才變就緒。macOS git 在 CLT 已安裝、`xcode-select --install` 回 already installed 時，不得標安裝失敗／找 IT，應走「請重開終端機」。  
5. **缺工具不鎖本課**：uv／git／Node／PowerShell 7 皆未就緒時，本課 `uv`／`uvx`／含 `git+` 的動作仍可點；確認框不提缺工具；確認後仍送進終端（失敗則一般失敗狀態＋終端原文）。  
6. **公開 git 失敗提示**：模擬 `git+https` 失敗時，側邊欄有短提示且終端機可見完整輸出；產品不引導 `gh auth`。  
7. **無自訂命令**：UI 不提供任意命令輸入框；Environment 安裝項固定為 uv／git／Node／PowerShell 7。  
8. **側邊欄 IA**：環境區在本課區之上；勾選後一次安裝與重新檢查；兩大區可各自收合，預設展開。   
9. **本課片段**：Catalog 含合法 `snippets` 時，本課安裝下方出現「本課片段」；點複製把完整 `body` 寫入剪貼簿且不跳確認；無片段時整區不出現。非法 `snippets` 整份 Catalog 失敗。  

---

## 附錄：決策索引

| 票 | 摘要 |
|---|---|
| [01](../.scratch/classroom-one-click-install/issues/01-research-toolchain-install-win-mac.md) | 工具鏈安裝／偵測研究 |
| [02](../.scratch/classroom-one-click-install/issues/02-research-vscode-terminal-sidebar-apis.md) | 終端機與側邊欄 API |
| [03](../.scratch/classroom-one-click-install/issues/03-grilling-catalog-schema.md) | Catalog schema |
| [04](../.scratch/classroom-one-click-install/issues/04-grilling-environment-lane-behavior.md) | Environment 行為（Course Lane「依依賴禁用」已由 [ADR 0010](./adr/0010-course-lane-ungated-by-environment-tools.md) 撤回） |
| [05](../.scratch/classroom-one-click-install/issues/05-grilling-trust-boundary.md) | 信任邊界 |
| [06](../.scratch/classroom-one-click-install/issues/06-grilling-git-https-auth.md) | git+https 假設 |
| [07](../.scratch/classroom-one-click-install/issues/07-prototype-sidebar-ia.md) | 側邊欄 IA |
| [08](../.scratch/classroom-one-click-install/issues/08-grilling-spec-outline-dod.md) | 規格大綱與 DoD |
| [09](../.scratch/classroom-one-click-install/issues/09-task-write-spec.md) | 撰寫本規格 |
| [10](../.scratch/classroom-one-click-install/issues/10-grilling-marketplace-publish.md) | 市集發佈策略 |
| [11](../.scratch/classroom-one-click-install/issues/11-grilling-macos-false-missing-install.md) | 假未安裝與 already-installed（[ADR 0011](./adr/0011-environment-probe-version-and-already-installed.md)） |
| — | 本課片段第四區（[ADR 0012](./adr/0012-lesson-snippet-copy-lane.md)） |
| — | 凡思 VS Code Nickname Redeem（[ADR 0013](./adr/0013-vans-nickname-redeem.md)） |
| — | PowerShell 7 為第四個 Environment Tool（[ADR 0015](./adr/0015-powershell7-environment-tool.md)） |
| — | Environment Lane 勾選後一次安裝（[ADR 0016](./adr/0016-environment-lane-batch-install.md)） |
