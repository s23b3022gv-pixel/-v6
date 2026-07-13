// ==========================================================================
// JavaScript Application: GOAL MAP (Multi-goal)
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
    // ----------------------------------------------------------------------
    // 1. 状態定義 (State)
    // ----------------------------------------------------------------------
    const state = {
        currentScreen: 'home',
        goals: [],           // [{id, title, subtasks:[{id,text,isCompleted}]}]
        activeGoalId: null,  // ダッシュボードで表示中のゴールID
        activeSubtaskId: null,

        // 入力フォームの下書き
        _draftGoal: '',
        _draftSubtasks: [],

        // 提案状態
        selectedTask: '',
        shuffledTasks: [],
        shuffleIndex: 0,

        // タイマー状態
        timerDuration: 300,
        timeLeft: 300,
        timerInterval: null,
        isPaused: false,

        // 統計データ
        stats: {
            todayCount: 0,
            totalCount: 0,
            lastCompletedDate: null,
            streak: 0
        }
    };

    // ----------------------------------------------------------------------
    // 2. 「最初の一歩」生成ロジック & クイックテンプレート
    // ----------------------------------------------------------------------
    // 小タスクの文章そのものを解析し、その文章に含まれる「対象」を抜き出して
    // 一歩の文章に必ず組み込むことで、ジャンル別の固定テンプレートに頼らず
    // 常にその小タスクに関係する提案を作る。
    //
    // 手順:
    //   1. analyzeTaskText() が末尾の動詞表現（を片付ける／を書く 等）を見つけ、
    //      その動詞の直前までを「対象」として切り出し、動作の種類を判定する。
    //   2. STEP_TEMPLATES の中から動作の種類に合ったテンプレート群を選び、
    //      「対象」を必ず埋め込んだ複数の候補文を生成する（ランダム生成はしない）。
    //   3. 候補は複数あるので、表示順だけをシャッフルし、
    //      「他の一歩にする」ではその中から次の候補を出す（内容は常にその小タスク由来）。

    // 対象を切り出すための「末尾の動詞表現 → 動作の種類」の対応表。
    // より長く具体的な表現を優先して判定する（末尾一致する最長の表現を採用する）。
    const ACTION_RULES = [
        { action: 'organize', suffixes: ['をまとめ直す', 'をまとめる', 'の整理をする', 'を整理する', 'を整理整頓する', 'を振り返る', 'を検討する', 'を分析する', 'を要約する', 'の要約をする'] },
        { action: 'tidy', suffixes: ['の片付けをする', 'を片付ける', 'の掃除をする', 'を掃除する', 'を捨てる', 'を洗う'] },
        { action: 'create', suffixes: ['を作成する', 'を制作する', 'を仕上げる', 'を完成させる', 'をデザインする', 'を設計する', 'を組み立てる', 'を組む', 'を作る'] },
        { action: 'write', suffixes: ['を執筆する', 'を記入する', 'を入力する', 'を書き出す', 'を書く'] },
        { action: 'read', suffixes: ['を読み返す', 'を読み進める', 'を読む'] },
        { action: 'memorize', suffixes: ['の復習をする', 'の予習をする', 'を復習する', 'を予習する', 'を暗記する', 'を覚える'] },
        { action: 'submit', suffixes: ['を送信する', 'を提出する', 'を送る', 'を出す'] },
        { action: 'prepare', suffixes: ['の準備をする', 'を準備する', 'を用意する'] },
        { action: 'practice', suffixes: ['のトレーニングをする', 'を練習する', 'を鍛える'] },
        { action: 'research', suffixes: ['をリサーチする', 'の確認をする', 'を調べる', 'を検索する', 'を確認する', 'をチェックする'] },
        { action: 'study', suffixes: ['の勉強をする', 'の学習をする', 'を勉強する', 'を学習する'] },
        { action: 'exercise', suffixes: ['の筋トレをする', 'のストレッチをする', 'の運動をする', 'を運動する'] },
        { action: 'contact', suffixes: ['に連絡する', 'へ連絡する', 'に相談する', 'に申し込む', 'を予約する'] },
        { action: 'decide', suffixes: ['を決める', 'を選ぶ'] }
    ];

    // 動作の種類ごとに、対象(obj)を必ず含む「5分以内でできる具体的な一歩」の候補文。
    const STEP_TEMPLATES = {
        organize: (obj) => [
            `${obj}に関する資料やメモを1つだけ開いて眺める`,
            `${obj}について今わかっていることを1行だけ書き出す`,
            `${obj}の資料を1つ選んで、タイトルだけメモに書く`,
            `${obj}のフォルダ（またはノート）を開いて中身をざっと見る`,
            `${obj}に関する項目を1つだけ箇条書きにする`
        ],
        tidy: (obj) => [
            `${obj}にある物を3つだけ元の場所に戻す`,
            `${obj}にある不要な物を1つだけゴミ箱に入れる`,
            `${obj}の一角だけサッと拭く、または掃く`,
            `${obj}から出ている物を1つだけ拾ってしまう`
        ],
        create: (obj) => [
            `${obj}の構成（見出しだけ）を紙に3行書く`,
            `${obj}用の新しいファイルを開いて名前を付けて保存する`,
            `${obj}のタイトル案を1つだけ書いてみる`,
            `${obj}に必要な材料や道具を1つだけ用意する`
        ],
        write: (obj) => [
            `${obj}の最初の1文だけ書いてみる`,
            `${obj}の見出しを1つだけ書く`,
            `${obj}について、今の考えを1行だけメモする`,
            `${obj}を書くためのメモ帳（またはファイル）を開く`
        ],
        read: (obj) => [
            `${obj}の最初の1ページ（または1段落）だけ読む`,
            `${obj}を開いて目次だけ眺める`,
            `${obj}のしおりが挟んであるページを開く`
        ],
        memorize: (obj) => [
            `${obj}の最初の3つだけを声に出して読む`,
            `${obj}のノートを開いて、1行だけ書く`,
            `${obj}のうち、今日やる範囲を1ページだけ開く`
        ],
        submit: (obj) => [
            `${obj}の宛先（送り先）を確認する`,
            `${obj}のファイルを開いて保存されているか確認する`,
            `${obj}に必要な項目を1つだけチェックする`
        ],
        prepare: (obj) => [
            `${obj}に必要な物を1つだけ用意する`,
            `${obj}のToDoを3つだけ書き出す`,
            `${obj}について、今すぐできることを1つだけ済ませる`
        ],
        practice: (obj) => [
            `${obj}を1回だけ、ゆっくり試してみる`,
            `${obj}のための道具を目の前に置く`,
            `${obj}の動きや流れを1つだけ確認する`
        ],
        research: (obj) => [
            `${obj}について検索キーワードを1つ考えて入力する`,
            `${obj}に関するページを1つだけ開いて眺める`,
            `${obj}について、今知っていることを1行書く`
        ],
        study: (obj) => [
            `${obj}の教材（教科書・アプリなど）を開く`,
            `${obj}のノートに今日の日付とタイトルだけ書く`,
            `${obj}の問題や単語を1つだけ確認する`
        ],
        exercise: (obj) => [
            `${obj}をするための服や道具を用意する`,
            `${obj}の前に、その場で伸びを3回する`,
            `${obj}を1回だけ、ゆっくり試してみる`
        ],
        contact: (obj) => [
            `${obj}の相手の連絡先を確認する`,
            `${obj}のために送る文章を1行だけ書く`,
            `${obj}について、伝えたいことを1つメモする`
        ],
        decide: (obj) => [
            `${obj}の候補を1つだけ書き出す`,
            `${obj}について、今一番気になる選択肢を1つ選ぶ`
        ],
        generic: (obj) => [
            `${obj}に必要な道具やファイルを目の前に用意する`,
            `${obj}について、今の状況を1行だけメモに書く`,
            `${obj}の最初の部分だけ手をつけてみる`,
            `${obj}に関するページやファイルを1つだけ開く`
        ]
    };

    // どの動作の種類でも使える、対象を含む追加候補（バリエーション確保用）
    function extraGenericSteps(obj) {
        return [
            `${obj}について、3分だけタイマーをかけて手を動かす`,
            `${obj}のために、今すぐできる一番小さな作業を1つだけ選ぶ`
        ];
    }

    // 小タスクの文章から「対象」と「動作の種類」を抜き出す
    function analyzeTaskText(rawText) {
        const text = (rawText || '').trim();
        if (!text) return { object: '', action: 'generic' };

        let bestObject = null;
        let bestAction = 'generic';
        let bestSuffixLen = -1;

        ACTION_RULES.forEach(rule => {
            rule.suffixes.forEach(suffix => {
                if (text.endsWith(suffix) && text.length > suffix.length && suffix.length > bestSuffixLen) {
                    bestObject = text.slice(0, text.length - suffix.length).trim();
                    bestAction = rule.action;
                    bestSuffixLen = suffix.length;
                }
            });
        });

        if (bestObject) {
            return { object: bestObject, action: bestAction };
        }

        // どの動詞表現にも当てはまらない場合は、末尾の一般的な語尾だけ除いて対象とみなす
        const fallbackObject = text.replace(/(をする|にする|する)$/, '').trim();
        return { object: fallbackObject || text, action: 'generic' };
    }

    // 小タスクの文章に基づいて「最初の一歩」の候補を複数生成する
    function generateStepCandidates(text) {
        const { object, action } = analyzeTaskText(text);
        const obj = object || (text || '').trim() || 'このタスク';
        const primaryBuilder = STEP_TEMPLATES[action] || STEP_TEMPLATES.generic;
        const candidates = [...primaryBuilder(obj), ...extraGenericSteps(obj)]
            .filter((v, i, arr) => arr.indexOf(v) === i); // 重複除去

        return shuffleArray(candidates);
    }

    const quickTemplates = {
        '卒研発表準備': {
            goal: '卒研発表の準備 🎓',
            subtasks: [
                '発表資料の構成（スライド構成）を紙に書き出す',
                'スライドのテンプレートを作成し、タイトルを書き込む',
                '最初の3枚（イントロ部分）のスライドを作成する'
            ]
        },
        '英語の勉強': {
            goal: '英語の勉強 📝',
            subtasks: [
                '単語帳の今日やる範囲のページを開く',
                '英単語を声に出して10個読んでみる',
                'ノートに重要フレーズを3つ書き出す'
            ]
        },
        '大掃除': {
            goal: '部屋の大掃除 🧹',
            subtasks: [
                '床に置いてある不要なゴミをすべて拾って捨てる',
                '机の上にある本や書類を棚に整理して戻す',
                '掃除機を部屋全体にサッとかける'
            ]
        },
        'ポートフォリオ作成': {
            goal: 'ポートフォリオ作成 💻',
            subtasks: [
                'ポートフォリオのワイヤーフレーム（画面設計）を紙に描く',
                'プロジェクトフォルダを作成し、HTMLとCSSファイルを準備する',
                '自己紹介セクションとヘッダー部分をコーディングする'
            ]
        }
    };

    const cheerMessages = [
        '始めることが一番大変。もうクリアしましたよ！',
        '完璧を目指さなくて大丈夫。1秒でも進めば大勝利！',
        '深呼吸して、自分のペースでゆったり進めましょう。',
        '小さな一歩が、大きなゴールへの地図になります。',
        '結果は気にせず、手を動かすことだけを楽しんで。',
        'ここまで来られた自分を、たくさん褒めてあげましょう！',
        '1行、1歩、1アクションで十分素晴らしい進捗です。',
        '「とりあえず5分だけ」が、すごい変化を生み出します。'
    ];

    // ----------------------------------------------------------------------
    // 3. 要素の取得 (DOM Elements)
    // ----------------------------------------------------------------------
    const screens = {
        home: document.getElementById('screen-home'),
        input: document.getElementById('screen-input'),
        dashboard: document.getElementById('screen-goal-dashboard'),
        proposal: document.getElementById('screen-proposal'),
        timer: document.getElementById('screen-timer'),
        complete: document.getElementById('screen-complete')
    };

    // ホーム画面
    const homeGoalList = document.getElementById('home-goal-list');
    const btnGoToAddGoal = document.getElementById('btn-go-to-add-goal');
    const btnResetAllData = document.getElementById('btn-reset-all-data');
    const homeStatsTotalCount = document.getElementById('home-stats-total-count');
    const homeStatsStreak = document.getElementById('home-stats-streak');

    // 設定画面
    const goalInput = document.getElementById('goal-input');
    const subtaskInput = document.getElementById('subtask-input');
    const subtaskDate = document.getElementById('subtask-date');
    const subtaskTime = document.getElementById('subtask-time');
    const btnAddSubtask = document.getElementById('btn-add-subtask');
    const subtaskListSetup = document.getElementById('subtask-list-setup');
    const quickTagBtns = document.querySelectorAll('.quick-tag-btn');
    const btnStart = document.getElementById('btn-start');
    const btnBackToHome = document.getElementById('btn-back-to-home');

    // ダッシュボード画面
    const dashboardGoalTitle = document.getElementById('dashboard-goal-title');
    const dashboardProgressPercent = document.getElementById('dashboard-progress-percent');
    const dashboardProgressBarFill = document.getElementById('dashboard-progress-bar-fill');
    const dashboardProgressRatio = document.getElementById('dashboard-progress-ratio');
    const dashboardTaskList = document.getElementById('dashboard-task-list');
    const dashboardSubtaskInput = document.getElementById('dashboard-subtask-input');
    const dashboardSubtaskDate = document.getElementById('dashboard-subtask-date');
    const dashboardSubtaskTime = document.getElementById('dashboard-subtask-time');
    const btnDashboardAddSubtask = document.getElementById('btn-dashboard-add-subtask');
    const btnResetGoal = document.getElementById('btn-reset-goal');
    const btnDashboardBackToHome = document.getElementById('btn-dashboard-back-to-home');

    // 提案画面
    const btnBackToDashboard = document.getElementById('btn-back-to-dashboard');
    const btnProposalToHome = document.getElementById('btn-proposal-to-home');
    const proposalPathGoal = document.getElementById('proposal-path-goal');
    const proposalPathSubtask = document.getElementById('proposal-path-subtask');
    const proposalGuideGoal = document.getElementById('proposal-guide-goal');
    const proposalGuideSubtask = document.getElementById('proposal-guide-subtask');
    const proposalTaskText = document.getElementById('proposal-task-text');
    const proposalDate = document.getElementById('proposal-date');
    const proposalTime = document.getElementById('proposal-time');
    const btnShuffle = document.getElementById('btn-shuffle');
    const btnExecute = document.getElementById('btn-execute');
    const btnAddToCalendar = document.getElementById('btn-add-to-calendar');

    // タイマー画面
    const btnTimerToHome = document.getElementById('btn-timer-to-home');
    const timerPathGoal = document.getElementById('timer-path-goal');
    const timerPathSubtask = document.getElementById('timer-path-subtask');
    const timerTaskSummary = document.getElementById('timer-task-summary');
    const timerBar = document.getElementById('timer-bar');
    const timerCountdown = document.getElementById('timer-countdown');
    const timerMessage = document.getElementById('timer-message');
    const btnPause = document.getElementById('btn-pause');
    const svgPause = document.getElementById('svg-pause');
    const svgPlay = document.getElementById('svg-play');
    const btnCompleteNow = document.getElementById('btn-complete-now');

    // 完了画面
    const statsTotalCount = document.getElementById('stats-total-count');
    const statsStreak = document.getElementById('stats-streak');
    const completeTaskAnnouncement = document.getElementById('complete-task-announcement');
    const completeGoalTitle = document.getElementById('complete-goal-title');
    const completeProgressBar = document.getElementById('complete-progress-bar');
    const completeProgressPercent = document.getElementById('complete-progress-percent');
    const completeProgressRatio = document.getElementById('complete-progress-ratio');
    const btnNextAction = document.getElementById('btn-next-action');
    const confettiCanvas = document.getElementById('confetti-canvas');

    // ----------------------------------------------------------------------
    // 4. 初期化処理 (Initialization)
    // ----------------------------------------------------------------------
    initApp();

    function initApp() {
        clearLegacyData();
        loadStats();
        loadGoals();
        setupEventListeners();
        renderHome();
        showScreen('home');
    }

    // アプリバージョンが変わったとき（旧テストデータがあるとき）に自動でリセット
    function clearLegacyData() {
        const CURRENT_VERSION = 'goalmap-1';
        if (localStorage.getItem('goalmap_version') !== CURRENT_VERSION) {
            localStorage.removeItem('first5min_goals');
            localStorage.removeItem('first5min_goal');
            localStorage.removeItem('first5min_subtasks');
            localStorage.removeItem('first5min_stats');
            localStorage.setItem('goalmap_version', CURRENT_VERSION);
        }
    }

    // 手動で全データをリセットする
    function resetAllData() {
        localStorage.removeItem('first5min_goals');
        localStorage.removeItem('first5min_stats');
        state.goals = [];
        state.activeGoalId = null;
        state.activeSubtaskId = null;
        state.stats = { todayCount: 0, totalCount: 0, lastCompletedDate: null, streak: 0 };
        renderHome();
    }

    // ----------------------------------------------------------------------
    // 5. データ永続化 (Storage Management)
    // ----------------------------------------------------------------------
    function loadStats() {
        const savedStats = localStorage.getItem('first5min_stats');
        const todayStr = getTodayString();
        if (savedStats) {
            try {
                const parsed = JSON.parse(savedStats);
                state.stats = { ...state.stats, ...parsed };
                if (state.stats.lastCompletedDate !== todayStr) {
                    const yesterdayStr = getYesterdayString();
                    if (state.stats.lastCompletedDate !== yesterdayStr) {
                        state.stats.streak = 0;
                    }
                    state.stats.todayCount = 0;
                }
            } catch (e) {
                console.error('統計データの読み込みに失敗しました。', e);
            }
        }
    }

    function saveStats() {
        localStorage.setItem('first5min_stats', JSON.stringify(state.stats));
    }

    function loadGoals() {
        // 新しいマルチゴール形式を試みる
        const savedGoals = localStorage.getItem('first5min_goals');
        if (savedGoals) {
            try {
                state.goals = JSON.parse(savedGoals);
                return;
            } catch (e) {
                console.error('ゴールデータの読み込みに失敗しました。', e);
            }
        }
        // 旧シングルゴール形式からの移行
        const oldGoal = localStorage.getItem('first5min_goal');
        const oldSubtasks = localStorage.getItem('first5min_subtasks');
        if (oldGoal && oldSubtasks) {
            try {
                state.goals = [{
                    id: Date.now(),
                    title: oldGoal,
                    subtasks: JSON.parse(oldSubtasks)
                }];
                saveGoals();
                localStorage.removeItem('first5min_goal');
                localStorage.removeItem('first5min_subtasks');
            } catch (e) {
                console.error('旧データの移行に失敗しました。', e);
            }
        }
    }

    function saveGoals() {
        localStorage.setItem('first5min_goals', JSON.stringify(state.goals));
    }

    function getActiveGoal() {
        return state.goals.find(g => g.id === state.activeGoalId);
    }

    function getTodayString() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function getYesterdayString() {
        const d = new Date();
        d.setDate(d.getDate() - 1);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    // ----------------------------------------------------------------------
    // 6. 画面切り替えロジック
    // ----------------------------------------------------------------------
    function showScreen(screenKey) {
        Object.values(screens).forEach(screen => screen.classList.remove('active'));
        screens[screenKey].classList.add('active');
        state.currentScreen = screenKey;

        if (screenKey === 'complete') {
            runConfetti();
            updateCompleteScreenUI();
        }
        if (screenKey === 'home') {
            renderHome();
        }
    }

    function goHome() {
        clearInterval(state.timerInterval);
        state.activeSubtaskId = null;
        showScreen('home');
    }

    // ----------------------------------------------------------------------
    // 7. イベントハンドラ
    // ----------------------------------------------------------------------
    function setupEventListeners() {
        // --- ホーム画面 ---
        btnGoToAddGoal.addEventListener('click', () => {
            resetInputForm();
            showScreen('input');
        });

        btnResetAllData.addEventListener('click', () => {
            if (confirm('すべてのゴールと進捗データを削除しますか？\nこの操作は取り消せません。')) {
                resetAllData();
            }
        });

        // --- 設定画面 ---
        btnBackToHome.addEventListener('click', () => goHome());

        goalInput.addEventListener('input', () => {
            state._draftGoal = goalInput.value.trim();
            updateInputScreenState();
            quickTagBtns.forEach(btn => btn.classList.remove('selected'));
        });

        btnAddSubtask.addEventListener('click', () => addSetupSubtask());
        subtaskInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); addSetupSubtask(); }
        });

        quickTagBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const value = btn.getAttribute('data-value');
                const template = quickTemplates[value];
                if (template) {
                    goalInput.value = template.goal;
                    state._draftGoal = template.goal;
                    state._draftSubtasks = template.subtasks.map((text, i) => ({
                        id: Date.now() + i,
                        text,
                        isCompleted: false
                    }));
                    renderSetupSubtasks();
                } else {
                    goalInput.value = value;
                    state._draftGoal = value;
                }
                quickTagBtns.forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
                updateInputScreenState();
            });
        });

        btnStart.addEventListener('click', () => {
            const goalTitle = state._draftGoal || '';
            const subtasks = state._draftSubtasks || [];
            if (goalTitle.length > 0 && subtasks.length > 0) {
                const newGoal = { id: Date.now(), title: goalTitle, subtasks };
                state.goals.push(newGoal);
                state.activeGoalId = newGoal.id;
                saveGoals();
                renderDashboard();
                showScreen('dashboard');
            }
        });

        // --- ダッシュボード画面 ---
        btnDashboardBackToHome.addEventListener('click', () => goHome());

        btnDashboardAddSubtask.addEventListener('click', () => addDashboardSubtask());
        dashboardSubtaskInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); addDashboardSubtask(); }
        });

        btnResetGoal.addEventListener('click', () => {
            if (confirm('このゴールを削除しますか？\n（進捗もすべてリセットされます）')) {
                state.goals = state.goals.filter(g => g.id !== state.activeGoalId);
                state.activeGoalId = null;
                saveGoals();
                goHome();
            }
        });

        // --- 提案画面 ---
        btnBackToDashboard.addEventListener('click', () => {
            renderDashboard();
            showScreen('dashboard');
        });
        btnProposalToHome.addEventListener('click', () => goHome());

        btnShuffle.addEventListener('click', () => shuffleTask());
        btnExecute.addEventListener('click', () => {
            startTimer();
            showScreen('timer');
        });

        // 提案画面内の日時調整イベント
        proposalDate.addEventListener('change', () => {
            const goal = getActiveGoal();
            if (!goal) return;
            const task = goal.subtasks.find(t => t.id === state.activeSubtaskId);
            if (task) {
                task.scheduledDate = proposalDate.value;
                saveGoals();
            }
        });

        proposalTime.addEventListener('change', () => {
            const goal = getActiveGoal();
            if (!goal) return;
            const task = goal.subtasks.find(t => t.id === state.activeSubtaskId);
            if (task) {
                task.scheduledTime = proposalTime.value;
                saveGoals();
            }
        });

        // Googleカレンダー追加ボタンのクリックイベント
        btnAddToCalendar.addEventListener('click', () => {
            const goal = getActiveGoal();
            if (!goal) return;
            const task = goal.subtasks.find(t => t.id === state.activeSubtaskId);
            if (!task) return;

            const proposalText = state.selectedTask;
            const dateVal = proposalDate.value;
            const timeVal = proposalTime.value;

            if (!dateVal || !timeVal) {
                alert('Googleカレンダーに登録するためには、日付と時刻を設定してください。\n画面内の「予定日時の確認・調整」から設定できます。');
                return;
            }

            openGoogleCalendar(goal.title, task.text, proposalText, dateVal, timeVal);
        });

        // --- タイマー画面 ---
        btnTimerToHome.addEventListener('click', () => {
            if (confirm('タイマーを中断してホームに戻りますか？')) {
                goHome();
            }
        });
        btnPause.addEventListener('click', () => {
            state.isPaused ? resumeTimer() : pauseTimer();
        });
        btnCompleteNow.addEventListener('click', () => completeTask());

        // --- 完了画面 ---
        btnNextAction.addEventListener('click', () => {
            renderDashboard();
            showScreen('dashboard');
        });
    }

    // ----------------------------------------------------------------------
    // 8. 入力フォームのコントロール
    // ----------------------------------------------------------------------
    function resetInputForm() {
        state._draftGoal = '';
        state._draftSubtasks = [];
        goalInput.value = '';
        subtaskInput.value = '';
        subtaskDate.value = '';
        subtaskTime.value = '';
        quickTagBtns.forEach(btn => btn.classList.remove('selected'));
        renderSetupSubtasks();
        updateInputScreenState();
    }

    function updateInputScreenState() {
        const hasGoal = (state._draftGoal || '').length > 0;
        const hasTasks = (state._draftSubtasks || []).length > 0;
        if (hasGoal && hasTasks) {
            btnStart.removeAttribute('disabled');
        } else {
            btnStart.setAttribute('disabled', 'true');
        }
    }

    function addSetupSubtask() {
        const text = subtaskInput.value.trim();
        if (!text) return;
        if (!state._draftSubtasks) state._draftSubtasks = [];
        state._draftSubtasks.push({
            id: Date.now(),
            text,
            isCompleted: false,
            scheduledDate: subtaskDate.value || '',
            scheduledTime: subtaskTime.value || ''
        });
        subtaskInput.value = '';
        subtaskDate.value = '';
        subtaskTime.value = '';
        renderSetupSubtasks();
        updateInputScreenState();
    }

    function renderSetupSubtasks() {
        subtaskListSetup.innerHTML = '';
        (state._draftSubtasks || []).forEach(task => {
            const li = document.createElement('li');
            li.className = 'subtask-setup-item';

            const span = document.createElement('span');
            span.className = 'subtask-text';
            
            let datetimeStr = '';
            if (task.scheduledDate) {
                const [_, m, d] = task.scheduledDate.split('-');
                datetimeStr += ` 📅${m}/${d}`;
            }
            if (task.scheduledTime) {
                datetimeStr += ` ⏰${task.scheduledTime}`;
            }
            span.textContent = task.text + (datetimeStr ? ` (${datetimeStr.trim()})` : '');

            const btnRemove = document.createElement('button');
            btnRemove.className = 'btn-remove-subtask';
            btnRemove.setAttribute('aria-label', '削除');
            btnRemove.innerHTML = `
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>`;

            btnRemove.addEventListener('click', () => {
                state._draftSubtasks = state._draftSubtasks.filter(t => t.id !== task.id);
                renderSetupSubtasks();
                updateInputScreenState();
            });

            li.appendChild(span);
            li.appendChild(btnRemove);
            subtaskListSetup.appendChild(li);
        });
    }

    // ----------------------------------------------------------------------
    // 9. ホーム画面のレンダリング
    // ----------------------------------------------------------------------
    function renderHome() {
        homeGoalList.innerHTML = '';

        if (state.goals.length === 0) {
            homeGoalList.innerHTML = `
                <div class="home-empty-state">
                    <div class="home-empty-icon">🎯</div>
                    <p class="home-empty-title">まだゴールがありません</p>
                    <p class="home-empty-sub">下のボタンから最初のゴールを追加しましょう！</p>
                </div>`;
        } else {
            state.goals.forEach(goal => {
                const total = goal.subtasks.length;
                const completed = goal.subtasks.filter(t => t.isCompleted).length;
                const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

                const card = document.createElement('div');
                card.className = 'home-goal-card';
                card.innerHTML = `
                    <div class="home-goal-card-header">
                        <span class="home-goal-title">${goal.title}</span>
                        <span class="home-goal-percent">${percent}%</span>
                    </div>
                    <div class="progress-bar-container home-goal-bar">
                        <div class="progress-bar-fill" style="width:${percent}%"></div>
                    </div>
                    <div class="home-goal-meta">${completed} / ${total} タスク完了</div>`;

                card.addEventListener('click', () => {
                    state.activeGoalId = goal.id;
                    renderDashboard();
                    showScreen('dashboard');
                });
                homeGoalList.appendChild(card);
            });
        }

        if (homeStatsTotalCount) homeStatsTotalCount.textContent = state.stats.totalCount;
        if (homeStatsStreak) homeStatsStreak.textContent = state.stats.streak;
    }

    // ----------------------------------------------------------------------
    // 10. ダッシュボード画面のコントロール
    // ----------------------------------------------------------------------
    function addDashboardSubtask() {
        const text = dashboardSubtaskInput.value.trim();
        if (!text) return;
        const goal = getActiveGoal();
        if (!goal) return;

        goal.subtasks.push({
            id: Date.now(),
            text,
            isCompleted: false,
            scheduledDate: dashboardSubtaskDate.value || '',
            scheduledTime: dashboardSubtaskTime.value || ''
        });
        dashboardSubtaskInput.value = '';
        dashboardSubtaskDate.value = '';
        dashboardSubtaskTime.value = '';
        saveGoals();
        renderDashboard();
    }

    function renderDashboard() {
        const goal = getActiveGoal();
        if (!goal) return;

        dashboardGoalTitle.textContent = goal.title;

        const total = goal.subtasks.length;
        const completed = goal.subtasks.filter(t => t.isCompleted).length;
        const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

        dashboardProgressPercent.textContent = `${percent}%`;
        dashboardProgressBarFill.style.width = `${percent}%`;
        dashboardProgressRatio.textContent = `${completed} / ${total} タスク完了`;

        dashboardTaskList.innerHTML = '';
        goal.subtasks.forEach(task => {
            const li = document.createElement('li');
            li.className = `dashboard-task-item ${task.isCompleted ? 'completed' : ''}`;

            const statusIcon = document.createElement('div');
            statusIcon.className = 'task-status-icon';
            statusIcon.innerHTML = `
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="20 6 9 17 4 12"></polyline>
                </svg>`;

            // タイトルと日時バッジ用コンテナ
            const contentContainer = document.createElement('div');
            contentContainer.className = 'task-content-container';
            contentContainer.style.display = 'flex';
            contentContainer.style.flexDirection = 'column';
            contentContainer.style.flex = '1';
            contentContainer.style.overflow = 'hidden';

            const spanText = document.createElement('span');
            spanText.className = 'task-title-text';
            spanText.textContent = task.text;
            contentContainer.appendChild(spanText);

            // 日時バッジの追加
            const dateBadge = document.createElement('span');
            dateBadge.className = 'task-date-badge';
            
            let badgeText = '⏰ 日時設定';
            if (task.scheduledDate) {
                const [_, m, d] = task.scheduledDate.split('-');
                badgeText = `⏰ ${m}/${d}`;
                if (task.scheduledTime) {
                    badgeText += ` ${task.scheduledTime}`;
                }
            } else if (task.scheduledTime) {
                badgeText = `⏰ ${task.scheduledTime}`;
            }
            dateBadge.textContent = badgeText;
            contentContainer.appendChild(dateBadge);

            const arrowIcon = document.createElement('div');
            arrowIcon.className = 'task-arrow-icon';
            arrowIcon.innerHTML = `
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="9 18 15 12 9 6"></polyline>
                </svg>`;

            li.appendChild(statusIcon);
            li.appendChild(contentContainer);
            li.appendChild(arrowIcon);

            if (!task.isCompleted) {
                li.addEventListener('click', () => selectSubtask(task));

                // 日時バッジのクリックイベントでインライン編集をトリガー
                dateBadge.addEventListener('click', (e) => {
                    e.stopPropagation(); // 親のタスク選択イベントを防ぐ
                    
                    const existingEditor = li.querySelector('.inline-datetime-editor');
                    if (existingEditor) {
                        existingEditor.remove();
                    } else {
                        // 既に他で開いているエディタを削除
                        document.querySelectorAll('.inline-datetime-editor').forEach(el => el.remove());
                        
                        const editor = document.createElement('div');
                        editor.className = 'inline-datetime-editor';
                        editor.innerHTML = `
                            <div class="inline-editor-inputs">
                                <input type="date" class="datetime-input inline-date" value="${task.scheduledDate || ''}">
                                <input type="time" class="datetime-input inline-time" value="${task.scheduledTime || ''}">
                            </div>
                            <div class="inline-editor-actions">
                                <button class="btn-inline-cancel">キャンセル</button>
                                <button class="btn-inline-save">保存</button>
                            </div>
                        `;
                        
                        editor.querySelector('.btn-inline-cancel').addEventListener('click', (ev) => {
                            ev.stopPropagation();
                            editor.remove();
                        });
                        
                        editor.querySelector('.btn-inline-save').addEventListener('click', (ev) => {
                            ev.stopPropagation();
                            const newDate = editor.querySelector('.inline-date').value;
                            const newTime = editor.querySelector('.inline-time').value;
                            
                            task.scheduledDate = newDate;
                            task.scheduledTime = newTime;
                            
                            saveGoals();
                            renderDashboard();
                        });
                        
                        editor.addEventListener('click', (ev) => ev.stopPropagation());
                        
                        li.appendChild(editor);
                    }
                });
            }

            dashboardTaskList.appendChild(li);
        });
    }

    function selectSubtask(task) {
        const goal = getActiveGoal();
        if (!goal) return;
        state.activeSubtaskId = task.id;

        proposalPathGoal.textContent = goal.title;
        proposalPathSubtask.textContent = task.text;
        if (proposalGuideGoal) proposalGuideGoal.textContent = goal.title;
        if (proposalGuideSubtask) proposalGuideSubtask.textContent = task.text;

        // 提案画面の日時設定を反映
        proposalDate.value = task.scheduledDate || '';
        proposalTime.value = task.scheduledTime || '';

        generateProposal(task);
        showScreen('proposal');
    }

    // ----------------------------------------------------------------------
    // 11. 提案ロジック
    // ----------------------------------------------------------------------
    function generateProposal(task) {
        // その小タスクの文章そのものから「最初の一歩」の候補を複数生成する
        state.shuffledTasks = generateStepCandidates(task.text);
        state.shuffleIndex = 0;
        state.selectedTask = state.shuffledTasks[0];

        proposalTaskText.textContent = state.selectedTask;

        const card = document.getElementById('proposal-card');
        card.style.animation = 'none';
        card.offsetHeight;
        card.style.animation = 'scaleIn 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
    }

    function shuffleTask() {
        state.shuffleIndex = (state.shuffleIndex + 1) % state.shuffledTasks.length;
        state.selectedTask = state.shuffledTasks[state.shuffleIndex];

        const card = document.getElementById('proposal-card');
        card.style.transform = 'scale(0.95)';
        card.style.opacity = '0.5';
        setTimeout(() => {
            proposalTaskText.textContent = state.selectedTask;
            card.style.transform = 'scale(1)';
            card.style.opacity = '1';
        }, 150);
    }

    function shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }

    // ----------------------------------------------------------------------
    // 12. タイマーロジック
    // ----------------------------------------------------------------------
    function startTimer() {
        clearInterval(state.timerInterval);
        state.timeLeft = state.timerDuration;
        state.isPaused = false;

        const goal = getActiveGoal();
        const activeTask = goal?.subtasks.find(t => t.id === state.activeSubtaskId);

        timerPathGoal.textContent = goal ? goal.title : '';
        timerPathSubtask.textContent = activeTask ? activeTask.text : '小タスク';
        timerTaskSummary.textContent = state.selectedTask;

        updateTimerDisplay();
        updateCheerMessage();

        let cheerTimer = 0;
        state.timerInterval = setInterval(() => {
            if (!state.isPaused) {
                state.timeLeft--;
                cheerTimer++;
                updateTimerDisplay();
                if (cheerTimer >= 15) { updateCheerMessage(); cheerTimer = 0; }
                if (state.timeLeft <= 0) completeTask();
            }
        }, 1000);
    }

    function updateTimerDisplay() {
        const minutes = Math.floor(state.timeLeft / 60);
        const seconds = state.timeLeft % 60;
        timerCountdown.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        const progressFraction = state.timeLeft / state.timerDuration;
        timerBar.style.strokeDashoffset = 282.7 * (1 - progressFraction);
    }

    function updateCheerMessage() {
        const randomIndex = Math.floor(Math.random() * cheerMessages.length);
        timerMessage.style.opacity = '0';
        setTimeout(() => {
            timerMessage.textContent = cheerMessages[randomIndex];
            timerMessage.style.opacity = '1';
        }, 300);
    }

    function pauseTimer() {
        state.isPaused = true;
        svgPause.classList.add('hidden');
        svgPlay.classList.remove('hidden');
    }

    function resumeTimer() {
        state.isPaused = false;
        svgPause.classList.remove('hidden');
        svgPlay.classList.add('hidden');
    }

    // ----------------------------------------------------------------------
    // 13. 完了・進捗ロジック
    // ----------------------------------------------------------------------
    function completeTask() {
        clearInterval(state.timerInterval);

        const goal = getActiveGoal();
        if (goal) {
            const activeTask = goal.subtasks.find(t => t.id === state.activeSubtaskId);
            if (activeTask) activeTask.isCompleted = true;
        }
        saveGoals();

        const todayStr = getTodayString();
        const yesterdayStr = getYesterdayString();
        state.stats.totalCount++;
        state.stats.todayCount++;

        if (state.stats.lastCompletedDate === yesterdayStr) {
            state.stats.streak++;
        } else if (state.stats.lastCompletedDate !== todayStr) {
            state.stats.streak = 1;
        }
        state.stats.lastCompletedDate = todayStr;
        saveStats();

        showScreen('complete');
    }

    function updateCompleteScreenUI() {
        const goal = getActiveGoal();
        const activeTask = goal?.subtasks.find(t => t.id === state.activeSubtaskId);

        completeTaskAnnouncement.textContent = `小タスク「${activeTask ? activeTask.text : ''}」をクリアしました！`;
        completeGoalTitle.textContent = goal ? goal.title : '';

        const total = goal ? goal.subtasks.length : 0;
        const completed = goal ? goal.subtasks.filter(t => t.isCompleted).length : 0;
        const progressPercent = total > 0 ? Math.round((completed / total) * 100) : 0;

        completeProgressPercent.textContent = `${progressPercent}%`;
        completeProgressRatio.textContent = `${completed} / ${total} タスク完了`;
        statsTotalCount.textContent = state.stats.totalCount;
        statsStreak.textContent = state.stats.streak;

        completeProgressBar.style.width = '0%';
        setTimeout(() => { completeProgressBar.style.width = `${progressPercent}%`; }, 300);
    }

    // ----------------------------------------------------------------------
    // 14. Canvas紙吹雪エフェクト
    // ----------------------------------------------------------------------
    function runConfetti() {
        const ctx = confettiCanvas.getContext('2d');
        let animationFrameId;

        function resizeCanvas() {
            confettiCanvas.width = screens.complete.clientWidth;
            confettiCanvas.height = screens.complete.clientHeight;
        }
        resizeCanvas();

        const colors = [
            '#ff7b54', '#ffb26b', '#ffd56b', '#93abd3', '#a3e4db',
            '#38b000', '#70e000', '#ff0a54', '#ff477e', '#ff85a1'
        ];
        const particles = [];
        for (let i = 0; i < 120; i++) {
            particles.push({
                x: Math.random() * confettiCanvas.width,
                y: Math.random() * -confettiCanvas.height - 20,
                r: Math.random() * 6 + 4,
                color: colors[Math.floor(Math.random() * colors.length)],
                tiltAngleIncremental: Math.random() * 0.07 + 0.02,
                tiltAngle: 0,
                speed: Math.random() * 3 + 2
            });
        }

        function draw() {
            ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
            let remaining = 0;
            particles.forEach((p, index) => {
                p.tiltAngle += p.tiltAngleIncremental;
                p.y += p.speed;
                p.x += Math.sin(p.tiltAngle) * 0.5;
                const tilt = Math.sin(p.tiltAngle - index / 3) * 15;
                if (p.y < confettiCanvas.height) {
                    remaining++;
                    ctx.beginPath();
                    ctx.lineWidth = p.r;
                    ctx.strokeStyle = p.color;
                    ctx.moveTo(p.x + tilt + p.r / 2, p.y);
                    ctx.lineTo(p.x + tilt, p.y + tilt + p.r / 2);
                    ctx.stroke();
                }
            });
            if (remaining > 0 && state.currentScreen === 'complete') {
                animationFrameId = requestAnimationFrame(draw);
            } else {
                cancelAnimationFrame(animationFrameId);
                ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
            }
        }

        draw();
        window.addEventListener('resize', resizeCanvas);
    }

    // ----------------------------------------------------------------------
    // 15. Googleカレンダー連携ロジック
    // ----------------------------------------------------------------------
    function openGoogleCalendar(goalTitle, subtaskText, proposalText, scheduledDate, scheduledTime) {
        const startDateTime = new Date(`${scheduledDate}T${scheduledTime}`);
        const endDateTime = new Date(startDateTime.getTime() + 5 * 60 * 1000);
        
        const formatUTC = (date) => {
            return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
        };
        
        const dates = `${formatUTC(startDateTime)}/${formatUTC(endDateTime)}`;
        const title = encodeURIComponent(`GOAL MAP｜${goalTitle}：${subtaskText}`);
        
        const appUrl = window.location.href.split('#')[0];
        
        const detailsText = 
            `【最初の5分のアクション】\n${proposalText}\n\n` +
            `▼ 終わったらGOAL MAPを開いて完了ボタンを押しましょう！\n` +
            `${appUrl}`;
        const details = encodeURIComponent(detailsText);
        
        const calendarUrl = `https://www.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${dates}&details=${details}&sf=true&output=xml`;
        
        window.open(calendarUrl, '_blank');
    }
});
