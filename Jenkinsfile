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

            def changedFiles = []

            // Read changes reported by Jenkins Git checkout
            for (changeSet in currentBuild.changeSets) {
                for (entry in changeSet.items) {
                    for (file in entry.affectedFiles) {
                        changedFiles.add(file.path)
                    }
                }
            }

            echo "Changed files detected by Jenkins:"
            changedFiles.each {
                echo " - ${it}"
            }

            def isFirstBuild = currentBuild.previousBuild == null

            if (isFirstBuild) {

                echo "First Jenkins build: building both applications"

                env.BUILD_NODE = 'true'
                env.BUILD_WEB = 'true'

            } else {

                env.BUILD_NODE = changedFiles.any {
                    it.startsWith('node-app/')
                }.toString()

                env.BUILD_WEB = changedFiles.any {
                    it.startsWith('multi-app/')
                }.toString()
            }

            echo "================================"
            echo "NODE APP: ${env.BUILD_NODE}"
            echo "WEB APP:  ${env.BUILD_WEB}"
            echo "================================"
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
                                        -Dsonar.nodejs.executable=/usr/bin/node\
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
        // 5B. NODE.JS IMAGE SIGNING & VERIFICATION
        // ==========================================

        stage('Sign & Verify Node.js Image') {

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
                    ),
                    file(
                        credentialsId: 'cosign-private-key',
                        variable: 'COSIGN_KEY'
                    ),
                    string(
                        credentialsId: 'cosign-password',
                        variable: 'COSIGN_PASSWORD'
                    )
                ]) {

                    sh '''
                        IMAGE_DIGEST=$(docker inspect --format='{{index .RepoDigests 0}}' "$DOCKER_USERNAME/node-app:v1")
                        cosign sign --yes --key "${COSIGN_KEY}" "${IMAGE_DIGEST}"
                        cosign verify --key cosign.pub "${IMAGE_DIGEST}"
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
                        passwordVariable: 'DOCKER_PASSWORD',
                        )
                        ]) 
                        {
                            dir('multi-app') {
                                sh '''
                                echo "Building Static Web Docker image"
                                docker build -t "$DOCKER_USERNAME/webimage:v5" .
                                echo "$DOCKER_PASSWORD" | docker login 
                                -u "$DOCKER_USERNAME" 
                                --password-stdin
                                docker push "$DOCKER_USERNAME/webimage:v5"
                                '''
                                }
                                }
                                }
                                }
                    // ==========================================
                    // 8B. STATIC WEB IMAGE SIGNING & VERIFICATION
                    // ==========================================
        stage('Sign & Verify Web App Image') {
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
                                ),
                                file(
                                    credentialsId: 'cosign-private-key',
                                    variable: 'COSIGN_KEY'
                                    ),
                                    string(
                                        credentialsId: 'cosign-password',
                                        variable: 'COSIGN_PASSWORD'
                                        )
                                        ]) {
                                            sh '''
                                            IMAGE_DIGEST=$(docker inspect --format='{{index .RepoDigests 0}}' "$DOCKER_USERNAME/webimage:v5")
                                            cosign sign --yes --key "${COSIGN_KEY}" "${IMAGE_DIGEST}"
                                            cosign verify --key cosign.pub "${IMAGE_DIGEST}"
                                            '''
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



/*==================================================================================================================================================*/

/*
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

            def changedFiles = []

            // Read changes reported by Jenkins Git checkout
            for (changeSet in currentBuild.changeSets) {
                for (entry in changeSet.items) {
                    for (file in entry.affectedFiles) {
                        changedFiles.add(file.path)
                    }
                }
            }

            echo "Changed files detected by Jenkins:"
            changedFiles.each {
                echo " - ${it}"
            }

            def isFirstBuild = currentBuild.previousBuild == null

            if (isFirstBuild) {

                echo "First Jenkins build: building both applications"

                env.BUILD_NODE = 'true'
                env.BUILD_WEB = 'true'

            } else {

                env.BUILD_NODE = changedFiles.any {
                    it.startsWith('node-app/')
                }.toString()

                env.BUILD_WEB = changedFiles.any {
                    it.startsWith('multi-app/')
                }.toString()
            }

            echo "================================"
            echo "NODE APP: ${env.BUILD_NODE}"
            echo "WEB APP:  ${env.BUILD_WEB}"
            echo "================================"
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
                                        -Dsonar.nodejs.executable=/usr/bin/node\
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
 //                                       -Dsonar.host.url="$SONAR_HOST_URL" \
 //                                       -Dsonar.token="$SONAR_TOKEN"
//                                '''
//                            }
//                        }
//                    }
//                }
//            }
//        }
/*
                stage('Sign Image') {
            steps {
                withCredentials([
                    file(credentialsId: 'cosign-private-key', variable: 'COSIGN_KEY'),
                    string(credentialsId: 'cosign-password', variable: 'COSIGN_PASSWORD')
                ]) {
                    sh '''
                        IMAGE_DIGEST=$(docker inspect --format='{{index .RepoDigests 0}}' ${DOCKER_REPO}:${IMAGE_TAG})
                        cosign sign --yes --key "${COSIGN_KEY}" "${IMAGE_DIGEST}"
                    '''
                }
            }
        }

        stage('Verify Signed Image') {
            steps {
                sh '''
                    IMAGE_DIGEST=$(docker inspect --format='{{index .RepoDigests 0}}' ${DOCKER_REPO}:${IMAGE_TAG})
                    cosign verify --key cosign.pub "${IMAGE_DIGEST}"
                '''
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
*/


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

