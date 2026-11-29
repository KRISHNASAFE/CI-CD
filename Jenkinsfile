pipeline {
    agent 
    { label 'test-vm-agent'
    }

    options {
        skipDefaultCheckout(true)
        timestamps()
    }

    environment {
        DOCKER_REGISTRY_CREDS = 'DOCKER_REGISTRY_CREDS'
        SONAR_HOST_URL = credentials('sonar-host-url')

        BUILD_NODE = 'false'
        BUILD_WEB = 'false'
    }

    stages {

        // ==========================================
        // 1. CHECKOUT
        // ==========================================

        stage('Checkout') {
            steps {
                checkout scm

                echo 'Source code checked out successfully'

                sh '''
                    echo "Current branch:"
                    git branch --show-current

                    echo "Current commit:"
                    git rev-parse HEAD

                    echo "Repository structure:"
                    ls -la
                '''
            }
        }

        // ==========================================
        // 2. CHANGE DETECTION
        // ==========================================

        stage('Detect Application Changes') {
            steps {
                script {

                    def currentCommit = sh(
                        script: 'git rev-parse HEAD',
                        returnStdout: true
                    ).trim()

                    def previousCommit =
                        env.GIT_PREVIOUS_SUCCESSFUL_COMMIT

                    if (previousCommit &&
                        sh(
                            script: "git cat-file -e '${previousCommit}^{commit}' 2>/dev/null",
                            returnStatus: true
                        ) == 0) {

                        echo "Comparing commits:"
                        echo "Previous: ${previousCommit}"
                        echo "Current: ${currentCommit}"

                        def changes = sh(
                            script: "git diff --name-only ${previousCommit} ${currentCommit}",
                            returnStdout: true
                        ).trim()

                        echo "Changed files:\n${changes}"

                        env.BUILD_NODE =
                            changes.readLines().any {
                                it.startsWith('node-app/')
                            } ? 'true' : 'false'

                        env.BUILD_WEB =
                            changes.readLines().any {
                                it.startsWith('multi-app/')
                            } ? 'true' : 'false'

                    } else {

                        echo 'First build or previous commit unavailable.'
                        echo 'Building both applications.'

                        env.BUILD_NODE = 'true'
                        env.BUILD_WEB = 'true'
                    }

                    echo "Node App Changes: ${env.BUILD_NODE}"
                    echo "Static Web Changes: ${env.BUILD_WEB}"
                }
            }
        }

        // ==========================================
        // 3. NODE.JS APPLICATION
        // ==========================================

        stage('Build Node.js App') {

            when {
                expression {
                    env.BUILD_NODE == 'true'
                }
            }

            steps {
                dir('node-app') {

                    echo 'Building Node.js application'

                    sh '''
                        npm ci
                        npm run build
                        npm test
                    '''
                }
            }
        }

        // ==========================================
        // 4. NODE.JS SONARQUBE
        // ==========================================

        stage('SonarQube Analysis - Node App') {

            when {
                expression {
                    env.BUILD_NODE == 'true'
                }
            }

            steps {
                dir('node-app') {

                    withCredentials([
                        string(
                            credentialsId: 'SONAR_CREDS',
                            variable: 'SONAR_TOKEN'
                        )
                    ]) {

                        script {
                            def scannerHome = tool 'sonar-scanner'

                            withEnv([
                                "SCANNER_HOME=${scannerHome}"
                            ]) {

                                sh '''
                                    "$SCANNER_HOME/bin/sonar-scanner" \
                                        -Dsonar.projectKey=node-app \
                                        -Dsonar.projectName=node-app \
                                        -Dsonar.sources=. \
                                        -Dsonar.exclusions=node_modules/** \
                                        -Dsonar.host.url="$SONAR_HOST_URL" \
                                        -Dsonar.token="$SONAR_TOKEN"
                                '''
                            }
                        }
                    }
                }
            }
        }

        // ==========================================
        // 5. NODE.JS DOCKER DEPLOYMENT
        // ==========================================

        stage('Deploy Node.js App') {

            when {
                expression {
                    env.BUILD_NODE == 'true'
                }
            }

            steps {

                withCredentials([
                    usernamePassword(
                        credentialsId: "${DOCKER_REGISTRY_CREDS}",
                        usernameVariable: 'DOCKER_USERNAME',
                        passwordVariable: 'DOCKER_PASSWORD'
                    )
                ]) {

                    sh '''
                        echo "Building Node.js Docker image"

                        docker build \
                            -t "$DOCKER_USERNAME/node-app:v1" \
                            ./node-app

                        echo "$DOCKER_PASSWORD" | docker login \
                            -u "$DOCKER_USERNAME" \
                            --password-stdin

                        docker push "$DOCKER_USERNAME/node-app:v1"
                    '''
                }
            }
        }

        // ==========================================
        // 6. STATIC WEB APPLICATION
        // ==========================================

        stage('Build Static Web App') {

            when {
                expression {
                    env.BUILD_WEB == 'true'
                }
            }

            steps {

                dir('multi-app') {

                    echo 'Validating Static Web Application'

                    sh '''
                        test -f multiplication-app.html
                        test -f multiplication-app.css
                        test -f multiplication-app.js
                        test -f Dockerfile

                        echo "Static application files verified"
                    '''
                }
            }
        }

        // ==========================================
        // 7. STATIC WEB SONARQUBE
        // ==========================================

        stage('SonarQube Analysis - Web App') {

            when {
                expression {
                    env.BUILD_WEB == 'true'
                }
            }

            steps {

                dir('multi-app') {

                    withCredentials([
                        string(
                            credentialsId: 'SONAR_CREDS',
                            variable: 'SONAR_TOKEN'
                        )
                    ]) {

                        script {
                            def scannerHome = tool 'sonar-scanner'

                            withEnv([
                                "SCANNER_HOME=${scannerHome}"
                            ]) {

                                sh '''
                                    "$SCANNER_HOME/bin/sonar-scanner" \
                                        -Dsonar.projectKey=web-app \
                                        -Dsonar.projectName=web-app \
                                        -Dsonar.sources=. \
                                        -Dsonar.exclusions=Jenkinsfile*,**/*.md \
                                        -Dsonar.host.url="$SONAR_HOST_URL" \
                                        -Dsonar.token="$SONAR_TOKEN"
                                '''
                            }
                        }
                    }
                }
            }
        }

        // ==========================================
        // 8. STATIC WEB DOCKER DEPLOYMENT
        // ==========================================

        stage('Deploy Static Web App') {

            when {
                expression {
                    env.BUILD_WEB == 'true'
                }
            }

            steps {

                withCredentials([
                    usernamePassword(
                        credentialsId: "${DOCKER_REGISTRY_CREDS}",
                        usernameVariable: 'DOCKER_USERNAME',
                        passwordVariable: 'DOCKER_PASSWORD'
                    )
                ]) {

                    dir('multi-app') {

                        sh '''
                            echo "Building Static Web Docker image"

                            docker build \
                                -t "$DOCKER_USERNAME/webimage:v5" .

                            echo "$DOCKER_PASSWORD" | docker login \
                                -u "$DOCKER_USERNAME" \
                                --password-stdin

                            docker push "$DOCKER_USERNAME/webimage:v5"
                        '''
                    }
                }
            }
        }
    }

    // ==========================================
    // 9. POST ACTIONS
    // ==========================================

    post {

        always {

            echo 'Cleaning Docker login session'

            sh 'docker logout || true'
        }

        success {
            echo 'CI/CD Pipeline executed successfully'
        }

        failure {
            echo 'CI/CD Pipeline failed. Check console output.'
        }
    }
}

/*-----------------------------------------------------------------------------------END OF FILE ----------------------------------------------------------------------------------------------*/




/* 
pipeline {
    agent any

    environment {
        DOCKER_REGISTRY_CREDS = "DOCKER_REGISTRY_CREDS"
        SONAR_HOST_URL = credentials('sonar-host-url')
    }

    stages {

        stage('Checkout') {
            steps {
                checkout scm
            }
        }
*/
        /*
        =====================================================
        NODE APP
        =====================================================
        */
/*        stage('Build Node.js App') {
            when {
                expression {
                    def changes = sh(
                        script: "git diff --name-only HEAD~1 HEAD | grep '^node-app/' || true",
                        returnStdout: true
                    ).trim()
                    return changes != ''
                }
            }
            steps {
                dir('node-app') {
                    echo 'Building Node.js application'
                    sh 'npm install'
                    sh 'npm run build || true'
                    sh 'npm test'
                }
            }
        }
*/
/*        stage('SonarQube Analysis - Node App') {
            when {
                expression {
                    def changes = sh(
                        script: "git diff --name-only HEAD~1 HEAD | grep '^node-app/' || true",
                        returnStdout: true
                    ).trim()
                    return changes != ''
                }
            }
            steps {
                dir('node-app') {
                    withCredentials([
                        string(credentialsId: 'SONAR_CREDS', variable: 'SONAR_TOKEN')
                    ]) {
                        script {
                            
                        def scannerHome = tool 'sonar-scanner'
                        sh """
                        ${scannerHome}/bin/sonar-scanner \
                            -Dsonar.projectKey=node-app \
                            -Dsonar.projectName=node-app \
                            -Dsonar.sources=. \
                            -Dsonar.host.url=${SONAR_HOST_URL} \
                            -Dsonar.token=${SONAR_TOKEN}
                        """
                        }
                    }
                }
            }
        }
*/
/*       stage('Deploy Node.js App') {
            when {
                expression {
                    def changes = sh(
                        script: "git diff --name-only HEAD~1 HEAD | grep '^node-app/' || true",
                        returnStdout: true
                    ).trim()
                    return changes != ''
                }
            }
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: "${DOCKER_REGISTRY_CREDS}",
                        usernameVariable: 'DOCKER_USERNAME',
                        passwordVariable: 'DOCKER_PASSWORD'
                    )
                ]) {
                    echo "Building & Pushing Node.js Docker image for $DOCKER_USERNAME"
                    sh "docker build -t ${DOCKER_USERNAME}/node-app:v1 ./node-app"
                    sh 'echo $DOCKER_PASSWORD | docker login -u $DOCKER_USERNAME --password-stdin'
                    sh "docker push ${DOCKER_USERNAME}/node-app:v1"
                }
            }
        }
*/
        /*
        =====================================================
        STATIC WEB APP
        =====================================================
        */
/*        stage('Build Static Web App') {
            when {
                expression {
                    def changes = sh(
                        script: "git diff --name-only HEAD~1 HEAD | grep '^multi-app/' || true",
                        returnStdout: true
                    ).trim()
                    return changes != ''
                }
            }
            steps {
                dir('multi-app') {
                    echo 'Building Static Web App'
                }
            }
        }

        stage('SonarQube Analysis - Web App') {
            when {
                expression {
                    def changes = sh(
                        script: "git diff --name-only HEAD~1 HEAD | grep '^multi-app/' || true",
                        returnStdout: true
                    ).trim()
                    return changes != ''
                }
            }
            steps {
                dir('multi-app') {
                    withCredentials([
                        string(credentialsId: 'SONAR_CREDS', variable: 'SONAR_TOKEN')
                    ]) {
                        script 
                        {
                        
                        def scannerHome = tool 'sonar-scanner'
                            sh """
                        ${scannerHome}/bin/sonar-scanner \
                            -Dsonar.projectKey=web-app \
                            -Dsonar.projectName=web-app \
                            -Dsonar.sources=. \
                            -Dsonar.host.url=${SONAR_HOST_URL} \
                            -Dsonar.token=${SONAR_TOKEN}
                        """
                        }
                    }
                }
            }
        }
*/
/*        stage('Deploy Static Web App') {
            when {
                expression {
                    def changes = sh(
                        script: "git diff --name-only HEAD~1 HEAD | grep '^multi-app/' || true",
                        returnStdout: true
                    ).trim()
                    return changes != ''
                }
            }
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: "${DOCKER_REGISTRY_CREDS}",
                        usernameVariable: 'DOCKER_USERNAME',
                        passwordVariable: 'DOCKER_PASSWORD'
                    )
                ]) {
                    dir('multi-app') {
                        echo "Building & Pushing Static Web App Docker image for $DOCKER_USERNAME"
                        sh "docker build -t ${DOCKER_USERNAME}/webimage:v5 ."
                        sh 'echo $DOCKER_PASSWORD | docker login -u $DOCKER_USERNAME --password-stdin'
                        sh "docker push ${DOCKER_USERNAME}/webimage:v5"
                    }
                }
            }
        }
    }*/
/*
    post {
        always {
            echo 'Cleaning workspace and logging out Docker'
            sh 'docker logout || true'
        }
        success {
            echo 'Pipeline executed successfully'
        }
        failure {
            echo 'Pipeline failed'
        }
    }
}
*/

