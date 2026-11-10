# Classroom One-Click Install

課堂安裝的領域用語。現在的學生表面是 VS Code 擴充。Classroom App 五項都齊才取代它，成為唯一學生表面。此檔只記領域用語。

## Language

**Install Action**:
老師策展、學生可點的一筆安裝動作；含顯示名稱、必填的 Action Kind，以及背後要執行的指令意圖（例如 `uv add` 或 `uvx`），不必然等於 PyPI 套件短名。可點與否不依 Environment Tool 是否就緒。本期不另做「下載檔案進專案」的專用動作。
_Avoid_: 模組（單獨使用時易與 Python module 混淆）, package name（暗示只是短名）, File Asset 專用 kind, 把本課片段當成安裝動作, 因缺 uv／git 而禁用的動作

**Action Kind**:
標在單一 Install Action 上的封閉種類；欄位 `kind`，值為 `skill`／`package`／`mcp`（學生分別看到 tag「Skill」「套件」「MCP」）。純顯示標示：不分區、不收合、不改變啟用／執行／依賴行為。缺漏或非法值則整份 Course Catalog 載入失敗。不另增「檔案資產」kind——進專案的效果由 catalog 內既有動作（含其 `command`）完成。寫入 Workspace MCP Config 是某一筆 `command` 的事，不是因為 `kind` 為 `mcp`。本課片段不是一種 Action Kind。
_Avoid_: Action Group, 巢狀 groups, 依種類自動分區收合, 模組（單獨當領域詞或第四種 kind）, 開放任意字串 kind, 用 kind 驅動安裝邏輯, 用 kind:mcp 寫 .vscode/mcp.json, `asset`／`files`／`material`／`snippet` 當新 kind

**Lesson Snippet**:
老師策展、學生可複製到剪貼簿的一則本課文字；本期以貼進專案檔的起步程式為主。寫在 Course Catalog 頂層 `snippets`：必填 `id`／`title`／`body`，選填 `paste_hint`（只顯示「貼進哪裡」，不寫檔）。`body` 原樣保留，不 trim，不是 `command`。同一 `snippets` 陣列內 `id` 不可重複。Snippet Lane 依陣列順序編號並一次全部列出。點選只寫系統剪貼簿，不執行、不插入游標、不寫入工作區檔。Classroom App 改為顯示完整 `body` 供學生複製，仍不寫檔。Portal 存檔 round-trip 本期只改 `vans_coding_router`；`pegasi_router` 仍只重寫 `actions`，Pegasi 老師寫入的 `snippets` 存檔會消失，直到另開票。
_Avoid_: 欄位, 程式碼區塊（口頭可說、詞彙不用）, Action Kind `snippet`, `body` 改叫 `command` 或必填 `language`, 與安裝動作混成同一清單, 依進度解鎖, 老師上課中途即時推送, 以 Agent 提示詞為主用途, 插入游標處, 依路徑寫檔／File Asset, 宣稱 Pegasi 課堂已能保存片段

**Environment Tool**:
機器層級、固定清單的工具鏈成員（uv、git、Node.js、PowerShell 7）；用來讓本課安裝動作跑得起來。PowerShell 7 只認 `pwsh`，系統 PowerShell 5.1 不算。
_Avoid_: 全域模組, 系統套件（太寬）, 把 `powershell.exe` 5.1 當 PowerShell 7

**Course Catalog**:
某一課堂的策展清單：頂層 `actions` 列出 Install Action，頂層 `snippets` 列出 Lesson Snippet。缺 `snippets` 或 `snippets: []` 都等於沒有片段，不是錯誤。`snippets` 若出現但形狀非法（含缺欄、重複 id），整份 Catalog 失敗，不回半套。有課堂連線時，權威來源是學生所連 **Router**（`vans_coding_router` 或 `pegasi_router`，由 `routerBaseUrl` 決定）上、該 Classroom API Key 所屬 Class Session 的 YAML，經獨立 GET 拉取（與兌換解耦）。拉取時機：兌換成功後、擴充啟動且本機已有 key 時自動拉、以及手動重新載入／再試遠端；課堂結束後仍可拉最後一版。成功結果只留在記憶體，不寫回工作區 `classroom-installs.yaml`。擴充或 Classroom App「手上沒有可用 YAML」時 fallback 讀工作區根目錄該檔，並標明是本機清單。遠端合法但 `actions` 為空仍算「有 YAML」，不因此 fallback。Install Action 的 UI 在 Course Lane，Lesson Snippet 的 UI 在 Snippet Lane；使用 fallback 時顯示短提示並提供再試遠端。本期不做檔案資產一鍵進專案。不另開片段專用 API。
_Avoid_: 巢狀 `groups`（已撤回）, 應用內建唯一清單, 多份並行清單（同一學生同時多份有效 catalog）, 僅工作區根目錄 YAML 當唯一真相（已撤回）, 輪詢自動更新, 本機覆蓋遠端, 把遠端 catalog 寫進學生專案檔, 一級 File Asset／新 asset kind（本期不做）, 把清單 UI 併進 Router Lane, 靜默 fallback, 把空的遠端 `actions` 當成失敗, 只做 Vans Router 不做 Pegasi, 片段與安裝分兩次拉取, `snippets` 寫壞仍只出安裝清單, 存檔 normalize 只重寫 `actions` 而丢掉 `snippets`, 把 Session Model Allowlist 寫進同一份 YAML

**Router**:
學生透過設定 `routerBaseUrl` 連上的課堂後端；本期支援的兩個對等實作是 `vans_coding_router` 與 `pegasi_router`。Course Catalog 與 Session Model Allowlist 的 Portal 編輯、Session 儲存與 extension GET 契約必須在兩者保持一致，擴充不為 Pegasi／Vans 各寫一套 catalog 或模型清單邏輯。
_Avoid_: 只實作單一 router 部署, 兩套不相容的 catalog API／YAML 形狀, 只一邊 Router 做 Allowlist

**Router Lane**:
側邊欄最上方區塊（學生可見標題「課堂連線」）。連上凡思 Router 時：預設只看到 Invite Code、Classroom Nickname 與「連線」；主路徑為 Nickname Redeem → BYOK Setup。Google → Sign-in Handoff 為次要「使用 Google 登入」，點入後才露出一次性貼碼與「貼上並完成連線」。此捷徑只設計給 VS Code，不為 Cursor 做 Nickname Redeem。連上 Pegasi Router 時：沒有 Nickname Redeem，主路徑仍為 Invite Code → Google → Sign-in Handoff。等待期間邀請碼（凡思另加暱稱）仍可改。本機已有 Classroom API Key（已設定）時，顯示課堂名稱（Class Label），就緒 detail 統一為「Classroom API Key 已設定。」（含剛兌換成功與之後從密存還原），並提供 Copy Classroom API Key；Host Full Restart 後 Class Label 仍須與「已設定」一併還原。Host Full Restart／BYOK 重啟指引仍走右下角 toast，不塞進就緒 detail。未設定或 Clear Classroom Connection 後不顯示複製入口與 Class Label。可整區收合／展開。Portal 網頁兌換與下載 install 腳本僅為備援。Windows 與 macOS 同一套連線，不為 Mac 另加步驟。
_Avoid_: 塞進 Environment Lane, Course Lane, 僅命令面板而無側邊欄入口, 與 Portal 並列為同等主路徑, 無碼或（凡思）無暱稱仍兌換, 凡思上把 Google 當學生主按鈕, 對 Pegasi 也做 Nickname Redeem, 為 Cursor 做 Nickname Redeem, idle 就顯示貼碼／完成鈕, 未設定仍露出複製入口, 就緒 detail 再寫長串 BYOK／重啟說明（與密存還原兩套文案）, 重啟後只還原 key 卻丟課堂名稱, 為 macOS 另做一套連線

**Class Label**:
Router Lane 就緒時顯示的課堂識別文案（例如 class 名與 session 名以「·」串起）；來自兌換結果，不是 Classroom API Key 本體。須在本機已連線期間跨 Host Full Restart 仍可顯示；隨 Clear Classroom Connection 一併清除。
_Avoid_: 把 key 當顯示名, 僅記憶體暫存、重啟後消失卻仍稱已連線完整, 側邊欄常駐顯示 key

**Environment Lane**:
側邊欄中負責檢查／安裝 Environment Tool 的區塊；學生可整區收合／展開（在 Router Lane 之下，與 Course Lane 並列、可同時使用）。不是 Course Lane 的先決條件。清單順序固定為 uv、git、Node.js、PowerShell 7。學生勾選要裝的工具，按區級「安裝」一次確認、依序串行執行；列上沒有個別安裝／修復按鈕。未安裝與安裝失敗預勾；已就緒與「請重開終端」不預勾（就緒可手動勾當修復）。空選取時安裝鈕禁用、不提示。失敗即停；只有正在跑的列顯示安裝中；進行中鎖定勾選與按鈕。Windows 上 git／Node.js／PowerShell 7：本機有套件管理員（winget）時以 shell 安裝為主路徑，三條都加同一組安靜旗標（source winget、disable-interactivity、silent、兩條 accept）；沒有則改開官方下載或 Learn 安裝頁；uv 維持既有官方安裝腳本。同一批可混指令與開頁。macOS 上 uv／git／Node 仍由擴充在整合終端機發起安裝，不把學生送到下載頁自行選檔：git 為 Xcode Command Line Tools；uv 為 Astral 官方腳本；Node 以 nvm 安裝當時的官方 LTS，並把 default 指到 LTS；nvm 安裝腳本不釘版本、每次取上游當時最新。macOS PowerShell 7 開啟 Microsoft Learn〈Install PowerShell on macOS〉，不走 Homebrew、擴充不 sudo。不開官方 Node .pkg。任一安裝成功後仍請學生重開終端再重新檢查，不直接標就緒。官方安裝器明確表示已安裝／不必再裝時，視同本次流程成功（仍請重開終端），不當失敗。
_Avoid_: Windows 上 git／Node／PowerShell 7 只開下載頁當唯一路徑, 無 winget 仍強制 winget, 裝完自動標就緒而不重開終端, Mac Node 只開官網當唯一路徑, Mac Node 預設 Homebrew 或官方 .pkg, Mac PowerShell 7 走 Homebrew 或擴充 `sudo tar`, 把 Mac nvm 釘死某一主版號（如永遠 24）, 釘死 nvm 安裝腳本的版本號, 凍結 macOS 安裝路徑, 沒有 nvm 仍要求學生先手動裝 nvm, Linux 保證, 當作本課安裝前必須先過的關卡, 把 already installed 當安裝失敗, 把泛用結束碼 1 當成已安裝, 每一列各一顆安裝／修復按鈕, 命令面板當單工具安裝主入口, 空選取仍跳出確認或錯誤提示

**Course Lane**:
側邊欄中列出 Course Catalog 的 Install Action 並觸發執行的扁平清單區塊；學生可整區收合／展開。不分依 Action Kind 的子區。清單來源可來自 Session Catalog 或本機 fallback，但展示與點選仍在此區，不併進 Router Lane，也不承載 Lesson Snippet。與 Environment Lane 可並行：Environment Tool 未就緒時，清單與單一動作仍可點；擴充不因缺工具而禁用或拒絕執行。
_Avoid_: 把安裝清單 UI 併進課堂連線區, 把本課片段塞進本課安裝區, 連線成功後自動跑完所有動作, 依缺 uv／git／pwsh 禁用對應動作, 四工具未齊就鎖整區, 為寫 Workspace MCP Config 而注入 Classroom API Key, 缺 Classroom API Key 就禁用本課動作

**Snippet Lane**:
側邊欄第四區，學生可見標題「本課片段」，位於 Course Lane 正下方；列出本課 Lesson Snippet，學生可整區收合／展開。Catalog 沒有任何片段時整區不出現。每張卡：清單順序編號、`title`、有則顯示 `paste_hint`、約四行 `body` 預覽、主按鈕「複製」寫入完整 `body`。同一時間只展開一則全文（手風琴）。複製成功為短訊「已複製「〈title〉」。」；失敗為「無法複製本課片段。」不回顯 `body`、不寫勿分享。Catalog 整份失敗時此區不出現，錯誤仍只顯示在 Course Lane。
_Avoid_: 與安裝動作同一區, 沒有片段仍顯示空殼, 第四區放到 Course Lane 之上, 複製前再跳確認框（與執行 command 不同）, 永遠攤開全文, 多則同時展開全文, 只放複製 icon 當唯一入口, 複製預覽而非完整 body, 兩區各顯示一份 Catalog 錯誤, 成功文案寫勿分享

**Toolchain Ready**:
uv、git、Node.js、PowerShell 7 四者皆以接近學生預期的 shell PATH 偵測為可用（stdout 有可解析的版本行）的總覽狀態：優先 **VS Code** 整合終端，Shell Integration 不可用時可改以系統／登入殼 PATH；與是否由本擴充功能安裝無關，也不要求版本命令結束碼為 0。PowerShell 7 只認 `pwsh` 的可解析版本行，不認 `powershell.exe` 5.1。macOS 探測（主路徑與後備）須載入使用者本機 bin（如 `~/.local/bin`）；nvm 只接在 Node 探測，不得拖垮 uv／git／pwsh。只服務 Environment Lane 的總覽／徽章；不是 Course Lane 的總開關，也不用來啟用或禁用單一 Install Action。
_Avoid_: 環境安裝完成（未說明偵測基準）, 本擴充功能已執行安裝（不足以代表就緒）, 四工具未齊就不能裝任何本課項目, 依各動作所需工具是否就緒來啟用本課動作, 僅編輯器行程啟動當下 PATH, macOS 上只跑 node --version 卻不載入 nvm, 只靠 zsh -lc 當 Mac 唯一探測, 以 Cursor 為探測設計基準, 結束碼非 0 就當未安裝（即使已印版本）, uv／git／pwsh 探測因 nvm.sh 失敗而顯示未安裝, 把 Windows PowerShell 5.1 算進 Toolchain Ready

**Branded Distribution**:
同一套課堂安裝產品的市集／VSIX 發行身分。本 repo 是凡思發行；Pegasi 為另一個 Branded Distribution（獨立 repo，`upstream` 指回本 repo）。差異限於顯示名稱、圖示、強調色、extension id、預設 `routerBaseUrl`，以及 Nickname Redeem（只存在於凡思 Router；Pegasi 永不做這條路，學生仍走 Google + Sign-in Handoff）。Install Action／Lesson Snippet／Catalog GET 契約不為品牌各寫一套。
_Avoid_: 為每個品牌複製業務邏輯, Template 複製後永不合併, 要求 Pegasi 學生共用凡思 extension id, 把 Nickname Redeem 當成兩邊共享的 Router 契約

**Marketplace Install**:
VS Code 學生從 Visual Studio Marketplace 安裝本擴充功能的主路徑。
_Avoid_: 市集側載, Open VSX 安裝（本產品不上架 Open VSX）

**Sideload**:
以 `.vsix` 檔直接安裝擴充功能的備援路徑；用於 Cursor、離線、市集異常，或需固定某一版本時。
_Avoid_: 從市集安裝, 本機開發 Host（F5）當課堂安裝

**Class**:
老師擁有、比單堂上課更長壽的班；Class Session 屬於它。Classroom Nickname 的唯一範圍是一個 Class，不是全站、也不是單堂 Session。
_Avoid_: 把 Class Session 當成 Class, 用 Course Catalog 當班

**Classroom Nickname**:
學生在 Nickname Redeem 時輸入的身分字串，在同一個 Class 內唯一。比對只去掉前後空白，其餘逐字相同（大小寫有差）；去掉空白後若空則不是暱稱。同一 Class、同一暱稱跨堂課是同一人，不可改名；換一個字就是另一個學生。永不與 Google 使用者自動合併。教師可停用該學生；撞名不拆成兩人。
_Avoid_: Guest, Guest User, 登入名, 用 email 當身分, 學號當獨立身分欄, 自動合併 Google, 拆開撞名, 摺疊大小寫或中間空白

**Nickname Redeem**:
用 Invite Code 加上 Classroom Nickname 兌換該 Class Session 的 Classroom API Key。只出現在凡思 Router。擴充還在時，學生入口是 VS Code 的 Router Lane。Classroom App 給學生用之後，入口只在 Classroom App。不做 Portal 網頁、不為 Cursor 設計。每個 Class Session 預設允許，受 Session Seat Limit 限制，門檻是有效邀請碼（不是 Portal 開放註冊），不經 Google、也不經 Sign-in Handoff。Pegasi Router 沒有這條路。
_Avoid_: Guest redeem, 全班共用一把 key, 教師長效 key, 把這條路叫「連線登入」, Pegasi 也做暱稱兌換, Portal 網頁暱稱兌換, Cursor Nickname Redeem, 只放在 VS Code, Classroom App 另做 Google 登入, Classroom App 做 Pegasi

**Session Seat Limit**:
教師為單一 Class Session 設定、可 Nickname Redeem 的不同 Classroom Nickname 上限。預設 60，教師可改。已有的暱稱重連不佔新名額；Google 兌換不計入。滿了則新暱稱被拒。
_Avoid_: 全班共用 key 的額度, open_registration, 用此上限去限制 Google 學生

**Session Model Allowlist**:
老師在 Portal 的 Session 設定頁、為單一 Class Session 策展的可用模型子集。Codex App 的 Model Switch 在 Classroom 態使用的就是這份清單。候選只能來自 Router Model Template 裡已有的模型 id；本期不另做建議短清單、Class 預設清單或依上游整包勾選。未設定時視同允許 template 全集；明確存成空清單則不允許任何課堂模型。學生端與備援腳本打同一支 `GET /extension/chat-language-models`：帶 Classroom API Key 時回傳該寫入的 VCRouter 模型（未設定＝template 全集，空清單＝沒有模型）；擴充不自己解釋未設定／空。拉取時機與 Course Catalog 相同：兌換成功後、啟動且已有 key、手動重新載入／再試；不輪詢、不推送。Allowlist 上但不在 Template 的 id 只寫交集。BYOK Setup 把本機 VCRouter 模型同步成此清單（不在清單上的刪掉）。Router 對該 Session 的 Classroom API Key 也拒絕清單外的模型。Portal 備援 `install-vscode-models.cmd` 寫入同一份清單。不是 Install Action，也不是 Lesson Snippet，不寫進 Course Catalog。側邊欄不另列可用模型。
_Avoid_: 把 Allowlist 本身當成預設模型（預設見 Classroom Default Model）, 用來隱藏學生其他 provider, Class 層級共用清單, 擴充內建寫死的模型表, 新的 Action Kind, 塞進 Course Catalog YAML, 只改 Copilot 清單、router 不拒, 學生自己的 OpenRouter／Ollama 當候選來源, 全站第二層建議清單, 輪詢或老師一按推送到學生, 備援腳本寫 template 全集而不看 Allowlist, 另開 session-model-allowlist GET, 把 Allowlist 塞進兌換回應, 帶 key 的 GET 失敗就改寫 template 全集

**Classroom Default Model**:
連線期間，使用者層級 VS Code 設定 `chat.defaultModel` 指向 Session Model Allowlist 的第一個 VCRouter 模型 id，使新開的 Chat 對話自動使用課堂模型；已有內容的舊對話維持它自己的模型。寫入前記住學生原本的值（擴充存在 globalState，VansPod 存在 journal）；Clear Classroom Connection（VansPod 為切回 Native／結束）時，只有設定仍是我們寫的值才還原原值或刪除，學生自己改過就不動。Allowlist 同步改變第一個模型時跟著更新。擴充與 VansPod 用同一規則。見 [ADR 0018](./docs/adr/0018-classroom-default-model.md)。
_Avoid_: 用 `workbench.action.chat.open` 或改 `state.vscdb` 強切目前對話, 重啟後猜時間再選一次, 清除時無條件刪掉學生自己設的 `chat.defaultModel`, 擴充與 VansPod 各用一套切換方式

**Invite Code**:
老師為某一課堂發出、給學生兌換用的短碼；學生只在擴充內輸入，不經深連結或開啟登入的 URL 傳遞。凡思 Router 上空白邀請碼或空白 Classroom Nickname 都不可開始 Nickname Redeem；Sign-in Handoff 為備援。Portal 網頁兌換仍要 Google，不是 Nickname Redeem。有效邀請碼即可入場，威脅模型弱於「Google＋碼」；rate limit 仍非本擴充範圍。
_Avoid_: API key, session token, 邀請連結（若指整段 URL）, 把 Classroom Nickname 當成 Google 帳號

**Classroom API Key**:
兌換 Invite Code 後取得的 `vcr_sk_…` 憑證；編輯器以此呼叫 router 的 OpenAI-compatible API。擴充在兌換成功後保存它（Host secret、固定 hex id、覆寫同一格）；換新邀請碼時再跑一次流程並覆寫。本機不會隨課堂結束自動刪除。側邊欄與本課確認框不渲染 key 本體明文。Workspace MCP Config 不寫入此 key；學生第一次啟動該 MCP 時由編輯器以 input variable 詢問，可先用 Copy Classroom API Key 再貼。
_Avoid_: Portal session, Google token, upstream provider key, 在 Webview 常駐或展開顯示完整 `vcr_sk_…`, 把 key 寫進確認框或 command 字串, 把明文 key 寫進 chatLanguageModels.json 的 apiKey, 把明文 Bearer 寫進 .vscode/mcp.json

**Copy Classroom API Key**:
學生在本機已有 Classroom API Key 時，把 key 寫入系統剪貼簿。擴充在 Router Lane。Classroom App 在已連線時同樣提供，畫面不顯示 key 明文。成功回饋為一則短訊（已複製＋勿分享給不信任的人）。失敗同為短句且不回顯 key。清除連線後入口消失。不嘗試清空系統剪貼簿。
_Avoid_: 複製 Sign-in Handoff, 複製 Invite Code, 僅兌換成功當下可複製之後不可再拿, 靠畫面選取明文再複製, 側邊欄展開或常駐顯示完整 key, 命令面板為唯一入口, 只在單一 Host 或單一 Branded Distribution 提供, 每次複製前強制確認對話框, 清除連線時清空剪貼簿, 另做與「Classroom API Key」文案脫節的第二顆主按鈕當唯一複製入口

**Clear Classroom Connection**:
學生主動清除本機課堂連線：先刪 Host／擴充內的 Classroom API Key，再移除 VCRouter provider，清除本機保存的 Class Label，並將 Router Lane 重置為未兌換；不動其他 provider（如 OpenRouter），也不刪 Workspace MCP Config。在 Codex App，同時把 Model Switch 退回 Native。若本機 state DB 忙碌無法完成，不把內部錯誤原文給學生，引導 Host Full Restart 後再執行一次清除。
_Avoid_: 只清側邊欄狀態卻留 key, 清掉學生其他 BYOK, 每次兌換換新 secret id 造成堆積, 先改 JSON 再刪 key 導致半清, 對學生顯示 database is locked, 清除連線後仍留下 Class Label, 清除連線時刪掉 .vscode/mcp.json

**Sign-in Handoff**:
瀏覽器完成 Google 登入後交給擴充的短效、單次證明，僅供立刻兌換 Invite Code；不是長期 Portal session，兌換後即丟棄。凡思 Router 上這是 Google 備援，不是 Nickname Redeem 的預設路徑；Pegasi Router 上這仍是學生主路徑。備援／Pegasi 主路徑經 `vscode://` 深連結；深連結失敗時以瀏覽器顯示的一次性貼碼交回擴充。URI／貼碼皆不得承載 Classroom API Key。
_Avoid_: session credential（常駐）, API key in URI, oauth_state cookie, 失敗就只能改走 Portal, 凡思 Nickname Redeem 仍要 handoff

**Workspace MCP Config**:
工作區 `.vscode/mcp.json` 裡由本課安裝寫入的課堂 MCP（server 名 `vans-mcp`）。Authorization 使用 VS Code input variable（`${input:vcr_api_key}` 加上對應 `inputs`），檔內不含 Classroom API Key 明文。只保證 VS Code。與 Action Kind `mcp`（純顯示 tag）不是同一件事，也不是 Python 客戶端的 `peas-mcp.json`。清連線不刪；已有檔則只更新 `vans-mcp` 與該 input。不含密件，不必為此 gitignore。
_Avoid_: 登入／BYOK 後自動寫 MCP, user 層 mcp.json 當本課安裝結果, 用 kind:mcp 驅動寫檔, 把 peas-mcp.json 當成編輯器 MCP, 整份覆寫學生其他 MCP server, 在 Cursor 保證一鍵連上, 明文 Bearer 寫進 mcp.json, 把無密件的 mcp.json 當機密列入 gitignore, 為寫此檔而注入終端機環境變數, 用這份檔當成 Codex App 的課堂 MCP, Classroom App 在 command 之外另寫 Codex 或 Claude 的 MCP 設定

**Router Model Template**:
router 對所有 Class Session 提供的 VCRouter 模型全集。同一支 `GET /extension/chat-language-models`：不帶 Classroom API Key 時回這份全集（Portal 老師候選）；帶 key 時回該 Session 該寫入的子集。Session Model Allowlist 是它的子集。未設定 Allowlist 時，帶 key 的回應等於這份全集。擴充連線只打帶 key 的 GET，不在兌換前預檢 Template。模型 id 上的 `openrouter@`／`ollama_cloud@` 是 router 上游前綴，仍是 VCRouter 的一筆，不是學生自己加的 OpenRouter 或 Ollama provider。
_Avoid_: 學生自己的 OpenRouter／Ollama provider, 每堂自訂 url 的模型列, 把上游前綴當成第二個編輯器 provider, 未帶 key 與帶 key 拆成兩支不相容的模型 API, 兌換前預檢當擴充連線步驟

**BYOK Setup**:
把 router 的模型清單與 Classroom API Key 寫入**目前正在執行本擴充的**那個編輯器之語言模型／自訂端點設定，使 Copilot（或同等客戶端）能走課堂 router。`chatLanguageModels.json` 的 `apiKey` 必須是 Host 的 secret 參照（如 `${input:chat.lm.secret.…}`）；Classroom API Key 本體進 Host secret storage，不把 `vcr_sk_…` 明文當 `apiKey` 字串。僅支援 VS Code；Cursor 不自動寫入，改提示 Portal／手動。不一次改寫其他編輯器產品的設定路徑。模型清單向 router 拉取（單一真相在 router），不打包死在擴充裡。連線路徑為兌換後打帶 key 的 `GET /extension/chat-language-models`；不在兌換前打未帶 key 的 Template。實際寫入只信兌換後帶 key 的回應。帶 key 的 GET 失敗時留下已兌到的 key，不覆寫本機 VCRouter，不把 Template 全集當 fallback，也不跳 Host Full Restart；之後「重新載入／再試遠端」再打同一支 GET，寫入且清單有變才請重啟。寫入的 VCRouter 模型以該 Class Session 的 Session Model Allowlist 為準；本機已有、但不在清單上的 VCRouter 模型要刪掉。拉取時機與 Course Catalog 相同。兌換成功且本次有寫入模型時請 Host Full Restart。Portal 備援腳本走同一份清單。不含 Workspace MCP Config。
_Avoid_: 下載並執行 install-vscode-models.cmd 卻寫入 template 全集（備援仍須守 Allowlist）, 只合併模型卻不處理 key, 明文 Classroom API Key 寫進 `apiKey`, 一次寫入多個編輯器產品路徑, 以擴充內建 template 為唯一來源, 在 Cursor 自動寫 Host secret, 兌換成功後順便寫 .vscode/mcp.json, 帶 key 失敗就寫 Template 全集, 兌換前打未帶 key 的 Template 當連線門檻, 帶 key 失敗仍跳 Host Full Restart, 模型集合沒變仍強迫重啟, 只用 Reload Window 讓新模型清單生效, 把 Codex App 的 Model Switch 叫做 BYOK Setup, 擴充與 Model Switch 的 app 同時寫 `chatLanguageModels.json`

**Classroom App**:
取代凡思課堂安裝擴充的本機 app，只做凡思。連線只有 Nickname Redeem，沒有 Google、沒有 Pegasi。Nickname Redeem、環境工具、本課安裝動作、本課片段、Model Switch 五項都齊，才給學生用，同時擴充退場。環境工具沿用擴充的固定四項與一次確認。本課動作與 MCP 只執行 catalog 裡的 command，不另寫 Codex 或 Claude 的 MCP 設定。本課動作先顯示完整 command，學生確認後在 Project Folder 執行並顯示輸出。一次只跑一個 command。進行中不能換 Project Folder，也不能再啟動另一個。進行中仍可使用 Model Switch。關掉視窗不停止本機代理。要停代理須另外按停止。停止時拿掉 Codex 與 Claude Code 的路由覆寫，讓它們直接走自己的登入。下次開啟 app，再依當時的 Model Switch 把路由指回代理。停止期間 Copilot 的內建模型仍可用。選 VCRouter 會失敗，直到 app 再打開。
_Avoid_: 與擴充長期並存, 只做模型開關而把安裝留在擴充, 半套先上、擴充補洞, Codex plugin, opencodex, Classroom Card, Pegasi, Google 登入, 自動偵測專案資料夾, 在 command 之外另寫 MCP 設定, Cursor 學生繼續靠這包擴充, 指令進行中還能換資料夾或再啟動另一個 command, 關視窗就停代理, 停止後路由仍指著 127.0.0.1, 不提供停止

**Project Folder**:
學生在 Classroom App 指定的一個資料夾。環境安裝、本課 command，以及本機 `classroom-installs.yaml` fallback，都對這個資料夾。沒指定時仍可兌換、拉遠端清單、使用 Model Switch。換資料夾要學生再指定。
_Avoid_: 自動跟著 VS Code 或 Codex 目前視窗, 同時對多個資料夾, 沒指定資料夾仍執行安裝, 沒指定資料夾就不能兌換或切模型

**Codex App**:
學生用的 Codex，包含 ChatGPT 桌面版與 VS Code 裡的 Codex 擴充。兩者讀同一份使用者設定。與本專案的 VS Code 課堂擴充、以及 Copilot，不是同一個客戶端。
_Avoid_: VS Code 課堂擴充, Copilot, VS Code 裡的 Claude Code 擴充, Classroom Card, 把 plugin 卡片當成學生表面

**Native Codex Models**:
學生以 ChatGPT 登入後，Codex 內建的模型。此態的請求不進 Router。
_Avoid_: Router Model Template, 切換前已存在的自訂供應商模型, Session Model Allowlist, Native Claude Models

**Native Claude Models**:
學生以 claude.ai 登入後，Claude Code 內建的模型。此態的請求不進 Router。
_Avoid_: Native Codex Models, Session Model Allowlist, 把 Allowlist 裡的 id 當成 Claude 模型

**Native Copilot Models**:
VS Code 裡 Copilot 內建的模型。此態的請求不進 Router，也不進本機代理。
_Avoid_: Native Codex Models, Native Claude Models, Session Model Allowlist, VCRouter

**Model Switch**:
一個本機 app 上的同一開關，作用在這台電腦的 Codex 與 Claude Code。Classroom 態使用目前這把 Classroom API Key 所屬 Class Session 的 Session Model Allowlist，當下模型是 Router 回傳順序的第一個 id。換堂兌換後改用新堂清單的第一個 id。沒有 Classroom API Key、Allowlist 明確為空、或清除連線，都不能留在 Classroom 態。Allowlist 未設定不算空。再拉 Allowlist 失敗時留在 Classroom 態，繼續用上一份成功的清單，不退回 Native，也不改寫成 Template 全集。Native 態回到該客戶端自己的模型，不是切換前的第三方路由。Codex 的 `openai_base_url` 與 Claude Code 的 `ANTHROPIC_BASE_URL`（含 VS Code 的 `claudeCode.environmentVariables`）若已被其他工具佔用，Classroom App 只改這幾個路由位址，檔裡其他內容留著，並告訴學生原先指去哪裡，不顯示 key。Copilot 只寫 VCRouter，其他 provider 不動。VCRouter 只寫入一次，位址指到本機代理，之後常駐。開關不每次增刪這份清單。學生選了 VCRouter，請求才走 Classroom 態。選了 Native Copilot Models 時，開關管不到。第一次寫入後須完全退出 VS Code 再打開。
_Avoid_: 依專案或單一對話切換, 把 Model Switch 叫做 BYOK Setup, 切回 Native 時還原 opencodex 或其他自訂供應商, 「我的模型」, 沒有 key 或空 Allowlist 仍進入 Classroom 態, Allowlist 再拉失敗就退回 Native 或寫成 Template 全集, 在客戶端自排模型順序, Codex 與 Claude Code 各切各的, 每次切換都重開 VS Code, 宣稱開關能強制改掉 Copilot 內建模型, 擴充退場後仍要學生裝擴充才切得了模型, 發現其他工具佔用 Codex 或 Claude 路由就拒絕接手, Claude 被佔用就跳過, 覆蓋時不告訴學生, 覆蓋 Copilot 時清掉其他 provider, 為 Cursor 做 Model Switch, 覆蓋時整份換掉 config.toml 或 Claude 設定

**Host Full Restart**:
完整退出目前 Host 並自動再開同一 Host，使 Host secret／pending BYOK 等需進程重生才穩定的狀態生效；亦用於 Clear Classroom Connection 因本機忙碌失敗後、再試清除之前；以及 BYOK 寫入後 VCRouter 模型集合有變、Copilot 要重新讀 `chatLanguageModels.json` 時。學生可見動作為「重新啟動」。硬承諾：按下後必須回來，不可只關不開卻仍稱重啟。
_Avoid_: Reload Window（重載視窗）, 只執行退出卻不重開, 把「稍後手動重開」當成同等主路徑
